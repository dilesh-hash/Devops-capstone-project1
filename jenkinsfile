pipeline {
    agent any
    environment {
        AWS_REGION = "us-east-1"
        AWS_ACCOUNT_ID = "161327179286"
        ECR_REGISTRY = "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
        IMAGE_TAG = "${env.BUILD_NUMBER}"
    }
    stages {
        stage('1. Checkout Code') {
            steps { checkout scm }
        }
        stage('2. Unit Tests') {
            steps {
                sh '''
                pytest product-service/
                pytest cart-service/
                '''
            }
        }
        stage('3. SonarQube Scan') {
            steps {
                withSonarQubeEnv('SonarQube') {
                    sh '''
                    mkdir -p .sonar .scannerwork
                    docker run --rm --network host --user "$(id -u):$(id -g)" -e SONAR_USER_HOME=/usr/src/.sonar -v "$(pwd):/usr/src" sonarsource/sonar-scanner-cli -Dsonar.projectKey=ecommerce-app -Dsonar.sources=. -Dsonar.working.directory=/usr/src/.scannerwork -Dsonar.host.url=$SONAR_HOST_URL -Dsonar.login=$SONAR_AUTH_TOKEN
                    '''
                }
                timeout(time: 5, unit: 'MINUTES') {
                    waitForQualityGate abortPipeline: true
                }
            }
        }
        stage('4. Build Docker Images') {
            steps {
                sh """
                docker build -t ${ECR_REGISTRY}/ecommerce-frontend:${IMAGE_TAG} ./frontend
                docker build -t ${ECR_REGISTRY}/ecommerce-product:${IMAGE_TAG} ./product-service
                docker build -t ${ECR_REGISTRY}/ecommerce-cart:${IMAGE_TAG} ./cart-service
                """
            }
        }
        stage('5. Trivy Security Scan') {
            steps {
                sh """
                trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed ${ECR_REGISTRY}/ecommerce-frontend:${IMAGE_TAG}
                trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed ${ECR_REGISTRY}/ecommerce-product:${IMAGE_TAG}
                trivy image --exit-code 1 --severity CRITICAL --ignore-unfixed ${ECR_REGISTRY}/ecommerce-cart:${IMAGE_TAG}
                """
            }
        }
        stage('6. Push to AWS ECR') {
            steps {
                sh """
                aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR_REGISTRY}
                docker push ${ECR_REGISTRY}/ecommerce-frontend:${IMAGE_TAG}
                docker push ${ECR_REGISTRY}/ecommerce-product:${IMAGE_TAG}
                docker push ${ECR_REGISTRY}/ecommerce-cart:${IMAGE_TAG}
                """
            }
        }
        stage('7. Deploy Dev & Staging') {
            steps {
                sh """
                ANSIBLE_CONFIG=ansible/ansible.cfg ansible-playbook -i ansible/inventories/dev.ini ansible/deploy.yml -e "ecr_registry=${ECR_REGISTRY} image_tag=${IMAGE_TAG} aws_region=${AWS_REGION}"
                ANSIBLE_CONFIG=ansible/ansible.cfg ansible-playbook -i ansible/inventories/staging.ini ansible/deploy.yml -e "ecr_registry=${ECR_REGISTRY} image_tag=${IMAGE_TAG} aws_region=${AWS_REGION}"
                """
            }
        }
        stage('8. Approve & Deploy Prod') {
            steps {
                input message: 'Staging looks good! Deploy to Production?', ok: 'Yes, Go Live!'
                sh """
                ANSIBLE_CONFIG=ansible/ansible.cfg ansible-playbook -i ansible/inventories/prod.ini ansible/deploy.yml -e "ecr_registry=${ECR_REGISTRY} image_tag=${IMAGE_TAG} aws_region=${AWS_REGION}"
                """
            }
        }
    }
}
