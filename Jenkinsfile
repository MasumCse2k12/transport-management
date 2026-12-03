// =====================================================================================
// Ayon Transport — CI/CD pipeline
//   Checkout → Backend tests → Build images (parallel) → Push to GHCR → Deploy over SSH
//
// Required Jenkins plugins: Pipeline, Git, GitHub, Credentials Binding, Timestamper.
// Jenkins agent needs: docker (with buildx/compose not required), ssh, scp.
// All secrets live in Jenkins → Manage Jenkins → Credentials (IDs below). See docs/DEPLOYMENT.md.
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
    string(name: 'REGISTRY', defaultValue: 'ghcr.io/your-github-user', description: 'Image registry namespace (lowercase)')
    string(name: 'PUBLIC_URL', defaultValue: 'http://your-server-ip', description: 'Public site URL (used for CORS)')
    string(name: 'DB_HOST', defaultValue: 'localhost', description: 'Installed PostgreSQL host (localhost = same server)')
    string(name: 'DB_NAME', defaultValue: 'ayon_transport', description: 'Database name')
    string(name: 'REDIS_HOST', defaultValue: 'localhost', description: 'Installed Redis host')
    string(name: 'REDIS_PORT', defaultValue: '6379', description: 'Installed Redis port')
    choice(name: 'BACKEND_BIND_ADDR', choices: ['0.0.0.0', '127.0.0.1'],
           description: '0.0.0.0 = API port open to the outside; 127.0.0.1 = API only via the website /api proxy')
    string(name: 'APP_DIR', defaultValue: '/opt/ayon-transport', description: 'Install directory on the server')
  }

  environment {
    BACKEND_IMAGE  = "${params.REGISTRY}/ayon-backend"
    FRONTEND_IMAGE = "${params.REGISTRY}/ayon-frontend"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        script {
          def sha = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
          env.IMAGE_TAG = "${env.BUILD_NUMBER}-${sha}"
          currentBuild.displayName = "#${env.BUILD_NUMBER} ${sha}"
        }
      }
    }

    stage('Backend tests') {
      steps {
        // Runs `gradle test` inside the Dockerfile's "test" stage: no JDK needed on the agent,
        // and no host-path volume mounts (works with Docker-in-Docker Jenkins too).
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
            // `npm run build` inside the Dockerfile type-checks (tsc) before bundling
            sh 'docker build -t ${FRONTEND_IMAGE}:${IMAGE_TAG} -t ${FRONTEND_IMAGE}:latest frontend'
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
            REG_HOST="${REGISTRY%%/*}"
            echo "$REG_PASS" | docker login "$REG_HOST" -u "$REG_USER" --password-stdin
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
          sshUserPrivateKey(credentialsId: 'ayon-deploy-ssh', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER'),
          string(credentialsId: 'ayon-deploy-host',    variable: 'DEPLOY_HOST'),
          string(credentialsId: 'ayon-frontend-port',  variable: 'FRONTEND_PORT'),
          string(credentialsId: 'ayon-backend-port',   variable: 'BACKEND_PORT'),
          string(credentialsId: 'ayon-db-port',        variable: 'DB_PORT'),
          string(credentialsId: 'ayon-db-user',        variable: 'DB_USER'),
          string(credentialsId: 'ayon-db-password',    variable: 'DB_PASSWORD'),
          string(credentialsId: 'ayon-redis-password', variable: 'REDIS_PASSWORD'),
          string(credentialsId: 'ayon-jwt-secret',     variable: 'JWT_SECRET'),
          string(credentialsId: 'ayon-admin-password', variable: 'ADMIN_PASSWORD'),
          usernamePassword(credentialsId: 'ghcr-credentials', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')
        ]) {
          // Single-quoted Groovy string: secrets are expanded by the shell, never interpolated by Groovy
          // (keeps them out of the build log and the process list).
          sh '''
            set -eu

            # --- validate inputs ---
            for p in "$FRONTEND_PORT" "$BACKEND_PORT" "$DB_PORT" "$REDIS_PORT"; do
              case "$p" in ''|*[!0-9]*) echo "Port values must be numeric"; exit 1;; esac
            done
            for v in "$DB_USER" "$DB_PASSWORD" "$REDIS_PASSWORD" "$JWT_SECRET" "$ADMIN_PASSWORD"; do
              case "$v" in *"'"*|*'$'*) echo "Secrets must not contain single quotes or \\$"; exit 1;; esac
            done
            [ ${#JWT_SECRET} -ge 32 ] || { echo "JWT secret must be at least 32 characters"; exit 1; }

            SSH_OPTS="-i $SSH_KEY -o StrictHostKeyChecking=accept-new -o UserKnownHostsFile=$WORKSPACE/.known_hosts"
            TARGET="$SSH_USER@$DEPLOY_HOST"

            ssh $SSH_OPTS "$TARGET" "mkdir -p '$APP_DIR'"
            scp $SSH_OPTS docker-compose.prod.yml deploy/deploy.sh "$TARGET:$APP_DIR/"

            # --- write .env on the server via stdin (never stored on the Jenkins disk, never in argv) ---
            {
              printf "REGISTRY='%s'\\n"       "$REGISTRY"
              printf "IMAGE_TAG='%s'\\n"      "$IMAGE_TAG"
              printf "PUBLIC_URL='%s'\\n"     "$PUBLIC_URL"
              printf "FRONTEND_PORT='%s'\\n"  "$FRONTEND_PORT"
              printf "BACKEND_PORT='%s'\\n"   "$BACKEND_PORT"
              printf "BACKEND_BIND_ADDR='%s'\\n" "$BACKEND_BIND_ADDR"
              printf "DB_HOST='%s'\\n"        "$DB_HOST"
              printf "DB_PORT='%s'\\n"        "$DB_PORT"
              printf "DB_NAME='%s'\\n"        "$DB_NAME"
              printf "REDIS_HOST='%s'\\n"     "$REDIS_HOST"
              printf "REDIS_PORT='%s'\\n"     "$REDIS_PORT"
              printf "DB_USER='%s'\\n"        "$DB_USER"
              printf "DB_PASSWORD='%s'\\n"    "$DB_PASSWORD"
              printf "REDIS_PASSWORD='%s'\\n" "$REDIS_PASSWORD"
              printf "JWT_SECRET='%s'\\n"     "$JWT_SECRET"
              printf "ADMIN_PASSWORD='%s'\\n" "$ADMIN_PASSWORD"
            } | ssh $SSH_OPTS "$TARGET" "umask 077 && cat > '$APP_DIR/.env'"

            # --- registry login on the server so it can pull private images ---
            echo "$REG_PASS" | ssh $SSH_OPTS "$TARGET" "docker login '${REGISTRY%%/*}' -u '$REG_USER' --password-stdin" >/dev/null

            # --- run the deploy (pull, up, firewall, health check, rollback) ---
            ssh $SSH_OPTS "$TARGET" "bash '$APP_DIR/deploy.sh'"
          '''
        }
      }
    }
  }

  post {
    always {
      sh '''
        docker logout "${REGISTRY%%/*}" >/dev/null 2>&1 || true
        docker image rm -f "ayon-backend-test:${IMAGE_TAG:-none}" >/dev/null 2>&1 || true
        docker image prune -f >/dev/null 2>&1 || true
      '''
    }
    success { echo "Deployed ${env.IMAGE_TAG} → ${params.PUBLIC_URL}" }
    failure { echo 'Build or deploy failed. Check the stage logs above (deploy.sh prints backend logs and rolls back).' }
  }
}
