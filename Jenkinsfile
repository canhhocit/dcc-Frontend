pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '5'))
        timeout(time: 10, unit: 'MINUTES')
    }

    environment {
        NODE_OPTIONS = '--max-old-space-size=512'
        VITE_API_BASE_URL = ''
        DEPLOY_USER = 'amz'
        DEPLOY_HOST = '118.70.117.152'
        DEPLOY_PORT = '5505'
        WEB_ROOT    = '/var/www/devops-control-center'
        SSH_CRED_ID = 'dcc-server-ssh'
    }

    stages {
        stage('Install & Build') {
            steps {
                sh '''
                    set -e
                    if command -v npm >/dev/null 2>&1; then
                        npm ci --prefer-offline --no-audit
                        npm run build
                    else
                        CID=$(docker create --memory=768m --cpus=1 \
                            -e NODE_OPTIONS="--max-old-space-size=512" \
                            -e VITE_API_BASE_URL="" \
                            -w /app \
                            node:20-alpine \
                            sh -c "npm ci --no-audit && npm run build")
                        trap 'docker rm -f "$CID" >/dev/null 2>&1 || true' EXIT
                        docker cp "$PWD"/. "$CID":/app
                        docker start -a "$CID"
                        rm -rf dist
                        docker cp "$CID":/app/dist ./dist
                    fi
                '''
            }
        }

        stage('Deploy Static Bundle') {
            steps {
                withCredentials([sshUserPrivateKey(
                    credentialsId: "${SSH_CRED_ID}",
                    keyFileVariable: 'SSH_KEY',
                    usernameVariable: 'SSH_USER'
                )]) {
                    sh '''
                        set -e
                        SSH_OPTS="-i ${SSH_KEY} -p ${DEPLOY_PORT} -o StrictHostKeyChecking=accept-new"
                        tar -C dist -czf dist.tar.gz .
                        scp -i ${SSH_KEY} -P ${DEPLOY_PORT} -o StrictHostKeyChecking=accept-new dist.tar.gz ${SSH_USER}@${DEPLOY_HOST}:/tmp/dcc-dist.tar.gz
                        ssh ${SSH_OPTS} ${SSH_USER}@${DEPLOY_HOST} "
                            mkdir -p ${WEB_ROOT}_new &&
                            tar -xzf /tmp/dcc-dist.tar.gz -C ${WEB_ROOT}_new &&
                            rm -f /tmp/dcc-dist.tar.gz &&
                            rm -rf ${WEB_ROOT}_old &&
                            ([ -d ${WEB_ROOT} ] && mv ${WEB_ROOT} ${WEB_ROOT}_old || true) &&
                            mv ${WEB_ROOT}_new ${WEB_ROOT} &&
                            rm -rf ${WEB_ROOT}_old
                        "
                    '''
                }
            }
        }
    }

    post {
        always {
            cleanWs()
        }
    }
}
