$ErrorActionPreference = 'Stop'
function mk { & minikube @args; if ($LASTEXITCODE -ne 0) { throw 'Minikube command failed' } }
Push-Location (Join-Path $PSScriptRoot '..')
try {
    mk start --driver=docker --cpus=4 --memory=6144
    mk image build -t splitexpenses-backend:lab5 ./backend
    mk image build -t splitexpenses-frontend:lab5 ./frontend
    mk image build -t splitexpenses-consumer:lab5 ./consumer
    minikube kubectl -- create namespace splitexpenses --dry-run=client -o yaml | minikube kubectl -- apply -f -
    if ($LASTEXITCODE -ne 0) { throw 'Namespace failed' }
    $secret = minikube kubectl -- -n splitexpenses get secret sqlserver-secret --ignore-not-found -o name
    if ($LASTEXITCODE -ne 0) { throw 'Secret check failed' }
    if (-not $secret) {
        $password = 'Lab5!' + [Guid]::NewGuid().ToString('N') + 'aA9'
        minikube kubectl -- -n splitexpenses create secret generic sqlserver-secret "--from-literal=sa-password=$password"
        if ($LASTEXITCODE -ne 0) { throw 'Secret creation failed' }
    }
    minikube kubectl -- apply -f k8s/app.yaml
    if ($LASTEXITCODE -ne 0) { throw 'Apply failed' }
    minikube kubectl -- -n splitexpenses rollout restart deployment/backend deployment/frontend deployment/consumer
    if ($LASTEXITCODE -ne 0) { throw 'Restart failed' }
    minikube kubectl -- -n splitexpenses get pods
} finally { Pop-Location }
