// =====================================================================================
// Ayon Transport — CI/CD pipeline
//   Checkout → Backend tests → Build images (parallel) → Push to GHCR → Deploy over SSH
//
// Jenkins credentials (Manage Jenkins → Credentials → System → Global):
//   ayon-transport-env   Secret file             your ayon_transport.env (all app config + secrets)
//   ayon-deploy-ssh      SSH Username w/ key     user + private key Jenkins uses to log in to the server
//   ghcr-credentials     Username with password  GitHub user + PAT (write:packages, read:packages)
//
// Required plugins: Pipeline, Git, GitHub, Credentials Binding, Timestamper.
// Jenkins agent needs: docker, ssh, scp, bash. See docs/DEPLOYMENT.md.
// =====================================================================================
pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20'))
    timeout(time: 40, unit: 'MINUTES')
  }

  triggers {
    githubPush()   // GitHub webhook → http(s)://<jenkins>/github-webhook/
  }

  parameters {
    booleanParam(name: 'DEPLOY', defaultValue: true, description: 'Push images and deploy to the server')
    string(name: 'APP_DIR', defaultValue: '/opt/ayon-transport', description: 'Install directory on the server')
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        // Non-secret values needed for building come from the same env file
        withCredentials([file(credentialsId: 'ayon-transport-env', variable: 'APP_ENV_FILE')]) {
          script {
            def get = { key -> sh(script: "bash deploy/envget.sh ${key} \"\$APP_ENV_FILE\"", returnStdout: true).trim() }

            env.REGISTRY = get('REGISTRY').toLowerCase()          // GHCR requires lowercase
            if (!env.REGISTRY) { error('REGISTRY is missing in the ayon-transport-env file') }
            env.VITE_API_BASE_URL      = get('VITE_API_BASE_URL')
            env.VITE_BUSINESS_WHATSAPP = get('VITE_BUSINESS_WHATSAPP') ?: '01949308449'
            env.VITE_BUSINESS_BKASH    = get('VITE_BUSINESS_BKASH') ?: '01730038838'

            def sha = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
            env.IMAGE_TAG      = "${env.BUILD_NUMBER}-${sha}"
            env.BACKEND_IMAGE  = "${env.REGISTRY}/ayon-backend"
            env.FRONTEND_IMAGE = "${env.REGISTRY}/ayon-frontend"
            currentBuild.displayName = "#${env.BUILD_NUMBER} ${sha}"
          }
        }
      }
    }

    stage('Backend tests') {
      steps {
        // `gradle test` inside the Dockerfile's "test" stage: no JDK needed on the agent
        sh 'docker build --target test -t ayon-backend-test:${IMAGE_TAG} backend'
      }
    }

    stage('Build images') {
      parallel {
        stage('Backend image') {
          steps {
            sh 'docker build --target runtime -t ${BACKEND_IMAGE}:${IMAGE_TAG} -t ${BACKEND_IMAGE}:latest backend'
          }
        }
        stage('Frontend image') {
          steps {
            // VITE_* values from the env file are baked into the bundle; the build also type-checks (tsc)
            sh '''
              docker build \
                --build-arg VITE_API_BASE_URL="${VITE_API_BASE_URL:-}" \
                --build-arg VITE_BUSINESS_WHATSAPP="${VITE_BUSINESS_WHATSAPP}" \
                --build-arg VITE_BUSINESS_BKASH="${VITE_BUSINESS_BKASH}" \
                -t ${FRONTEND_IMAGE}:${IMAGE_TAG} -t ${FRONTEND_IMAGE}:latest frontend
            '''
          }
        }
      }
    }

    stage('Push images') {
      when { allOf { expression { params.DEPLOY }; anyOf { branch 'main'; expression { env.BRANCH_NAME == null } } } }
      steps {
        withCredentials([usernamePassword(credentialsId: 'ghcr-credentials',
                                          usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh '''
            set -eu
            echo "$REG_PASS" | docker login "${REGISTRY%%/*}" -u "$REG_USER" --password-stdin
            for img in "$BACKEND_IMAGE" "$FRONTEND_IMAGE"; do
              docker push "$img:$IMAGE_TAG"
              docker push "$img:latest"
            done
          '''
        }
      }
    }

    stage('Deploy') {
      when { allOf { expression { params.DEPLOY }; anyOf { branch 'main'; expression { env.BRANCH_NAME == null } } } }
      steps {
        withCredentials([
          file(credentialsId: 'ayon-transport-env', variable: 'APP_ENV_FILE'),
          sshUserPrivateKey(credentialsId: 'ayon-deploy-ssh', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER'),
          usernamePassword(credentialsId: 'ghcr-credentials', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')
        ]) {
          // Single-quoted Groovy string: values are expanded by the shell only. The env file is never printed.
          sh '''
            set -eu
            get() { bash deploy/envget.sh "$1" "$APP_ENV_FILE"; }

            # --- validate the env file ---
            for k in DB_HOST DB_PORT DB_NAME DB_USER DB_PASSWORD REDIS_HOST REDIS_PORT JWT_SECRET ADMIN_PASSWORD FRONTEND_PORT BACKEND_PORT; do
              [ -n "$(get "$k")" ] || { echo "Missing $k in the ayon-transport-env file"; exit 1; }
            done
            JWT=$(get JWT_SECRET)
            [ ${#JWT} -ge 32 ] || { echo "JWT_SECRET must be at least 32 characters"; exit 1; }

            # SSH target: DEPLOY_HOST if set, otherwise SERVER_IP
            DEPLOY_HOST=$(get DEPLOY_HOST); [ -n "$DEPLOY_HOST" ] || DEPLOY_HOST=$(get SERVER_IP)
            [ -n "$DEPLOY_HOST" ] || { echo "Set DEPLOY_HOST or SERVER_IP in the env file"; exit 1; }

            SSH_OPTS="-i $SSH_KEY -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$WORKSPACE/.known_hosts"
            TARGET="$SSH_USER@$DEPLOY_HOST"

            ssh $SSH_OPTS "$TARGET" "mkdir -p '$APP_DIR'"
            scp $SSH_OPTS docker-compose.prod.yml deploy/deploy.sh "$TARGET:$APP_DIR/"

            # --- install the env file as $APP_DIR/.env (mode 600), pinning this build's image tag ---
            {
              tr -d '\\r' < "$APP_ENV_FILE" | grep -vE '^(REGISTRY|IMAGE_TAG)='
              printf "\\nREGISTRY='%s'\\nIMAGE_TAG='%s'\\n" "$REGISTRY" "$IMAGE_TAG"
            } | ssh $SSH_OPTS "$TARGET" "umask 077 && cat > '$APP_DIR/.env'"

            # --- registry login on the server so it can pull private images ---
            echo "$REG_PASS" | ssh $SSH_OPTS "$TARGET" "docker login '${REGISTRY%%/*}' -u '$REG_USER' --password-stdin" >/dev/null

            # --- pull, up, firewall, health check, rollback ---
            ssh $SSH_OPTS "$TARGET" "bash '$APP_DIR/deploy.sh'"
          '''
        }
      }
    }
  }

  post {
    always {
      sh '''
        [ -n "${REGISTRY:-}" ] && docker logout "${REGISTRY%%/*}" >/dev/null 2>&1 || true
        docker image rm -f "ayon-backend-test:${IMAGE_TAG:-none}" >/dev/null 2>&1 || true
        docker image prune -f >/dev/null 2>&1 || true
      '''
    }
    success { echo "Deployed ${env.IMAGE_TAG}" }
    failure { echo 'Build or deploy failed. Check the stage logs above (deploy.sh prints backend logs and rolls back).' }
  }
}
