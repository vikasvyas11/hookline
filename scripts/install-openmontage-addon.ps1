# Copies the Hookline addon (pipeline manifest + director skills) into the OpenMontage checkout.
# Usage: powershell -File scripts/install-openmontage-addon.ps1 [-OpenMontage <path>]
param([string]$OpenMontage = (Join-Path $PSScriptRoot "..\..\OpenMontage"))
$ErrorActionPreference = "Stop"
$src = Join-Path $PSScriptRoot "..\openmontage-addon"
$om = (Resolve-Path $OpenMontage).Path
Copy-Item (Join-Path $src "pipeline_defs\*.yaml") (Join-Path $om "pipeline_defs") -Force
$dst = Join-Path $om "skills\pipelines"
New-Item -ItemType Directory -Force $dst | Out-Null
Copy-Item (Join-Path $src "skills\pipelines\*") $dst -Recurse -Force
Write-Host "Addon installed into $om"
$py = Join-Path $om ".venv\Scripts\python.exe"
if (Test-Path $py) {
  Push-Location $om
  & $py -I -c "import sys;sys.path.insert(0,'.');from lib.pipeline_loader import load_pipeline,get_stage_order;m=load_pipeline('outbound-pitch');print('outbound-pitch valid, stages:',get_stage_order(m))"
  Pop-Location
}
