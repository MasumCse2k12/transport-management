// =====================================================================================
// Ayon Transport — CI/CD pipeline (Jenkins runs on the SAME server as the app)
//   Checkout → Backend tests → Build images (parallel) → Deploy locally
//
// No image registry and no SSH: images are built into the server's local Docker and
// started from there with docker compose.
//
// Jenkins credential (Manage Jenkins → Credentials → System → Global):
//   ayon-transport-env   Secret file   your ayon_transport.env (all app config + secrets)
//
// One-time server setup (see docs/DEPLOYMENT.md):
//   sudo usermod -aG docker jenkins && sudo systemctl restart jenkins
//   sudo mkdir -p /opt/ayon-transport && sudo chown jenkins:jenkins /opt/ayon-transport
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
    githubPush()   // optional GitHub webhook → http(s)://<jenkins>/github-webhook/
  }

  parameters {
    booleanParam(name: 'DEPLOY', defaultValue: true, description: 'Deploy after a successful build')
    string(name: 'APP_DIR', defaultValue: '/opt/ayon-transport', description: 'Where the running app keeps its compose file and .env')
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        // Frontend build values come from the same env file
        withCredentials([file(credentialsId: 'ayon-transport-env', variable: 'APP_ENV_FILE')]) {
          script {
            def get = { key -> sh(script: "bash deploy/envget.sh ${key} \"\$APP_ENV_FILE\"", returnStdout: true).trim() }
            env.VITE_API_BASE_URL      = get('VITE_API_BASE_URL')
            env.VITE_BUSINESS_WHATSAPP = get('VITE_BUSINESS_WHATSAPP') ?: '01949308449'
            env.VITE_BUSINESS_BKASH    = get('VITE_BUSINESS_BKASH') ?: '01730038838'

            def sha = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
            env.IMAGE_TAG = "${env.BUILD_NUMBER}-${sha}"
            currentBuild.displayName = "#${env.BUILD_NUMBER} ${sha}"
          }
        }
      }
    }

    stage('Backend tests') {
      steps {
        // `gradle test` inside the Dockerfile's "test" stage: no JDK needed on the server
        sh 'docker build --target test -t ayon-backend-test:${IMAGE_TAG} backend'
      }
    }

    stage('Build images') {
      parallel {
        stage('Backend image') {
          steps {
            sh 'docker build --target runtime -t ayon-backend:${IMAGE_TAG} backend'
          }
        }
        stage('Frontend image') {
          steps {
            // VITE_* values are baked into the bundle; the build also type-checks (tsc)
            sh '''
              docker build \
                --build-arg VITE_API_BASE_URL="${VITE_API_BASE_URL:-}" \
                --build-arg VITE_BUSINESS_WHATSAPP="${VITE_BUSINESS_WHATSAPP}" \
                --build-arg VITE_BUSINESS_BKASH="${VITE_BUSINESS_BKASH}" \
                -t ayon-frontend:${IMAGE_TAG} frontend
            '''
          }
        }
      }
    }

    stage('Deploy') {
      when { allOf { expression { params.DEPLOY }; anyOf { branch 'main'; expression { env.BRANCH_NAME == null } } } }
      steps {
        withCredentials([file(credentialsId: 'ayon-transport-env', variable: 'APP_ENV_FILE')]) {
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

            # --- install compose file, deploy script and .env (mode 600) into APP_DIR ---
            [ -w "$APP_DIR" ] || { echo "$APP_DIR is not writable by $(whoami). Run: sudo mkdir -p $APP_DIR && sudo chown $(whoami):$(whoami) $APP_DIR"; exit 1; }
            install -m 644 docker-compose.prod.yml "$APP_DIR/docker-compose.prod.yml"
            install -m 755 deploy/deploy.sh "$APP_DIR/deploy.sh"
            umask 077
            {
              tr -d '\\r' < "$APP_ENV_FILE" | grep -vE '^IMAGE_TAG='
              printf "\\nIMAGE_TAG='%s'\\n" "$IMAGE_TAG"
            } > "$APP_DIR/.env.tmp"
            mv "$APP_DIR/.env.tmp" "$APP_DIR/.env"

            # --- start the new images (health check + automatic rollback inside) ---
            bash "$APP_DIR/deploy.sh"
          '''
        }
      }
    }
  }

  post {
    always {
      sh '''
        docker image rm -f "ayon-backend-test:${IMAGE_TAG:-none}" >/dev/null 2>&1 || true
        docker image prune -f >/dev/null 2>&1 || true
      '''
    }
    success { echo "Deployed ${env.IMAGE_TAG}" }
    failure { echo 'Build or deploy failed. Check the stage logs above (deploy.sh prints backend logs and rolls back).' }
  }
}
