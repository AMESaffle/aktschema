# Skapar en genvag pa skrivbordet som oppnar Aktivitetsplan som en egen app i Microsoft Edge, med egen ikon.
$dir  = Split-Path -Parent $MyInvocation.MyCommand.Path
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { Write-Host 'Hittade inte Microsoft Edge.'; Read-Host 'Tryck Enter for att stanga'; exit 1 }
$url  = ([System.Uri](Join-Path $dir 'index.html')).AbsoluteUri
$path = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Aktivitetsplan.lnk'
$lnk  = (New-Object -ComObject WScript.Shell).CreateShortcut($path)
$lnk.TargetPath       = $edge
$lnk.Arguments        = '--app="' + $url + '"'
$lnk.WorkingDirectory = $dir
$lnk.IconLocation     = (Join-Path $dir 'aktivitetsplan.ico') + ',0'
$lnk.Description      = 'Aktivitetsplan Schema'
$lnk.Save()
Write-Host 'Klart! Genvagen "Aktivitetsplan" ligger pa skrivbordet.'
Write-Host 'Hogerklicka pa den och valj "Fasta pa aktivitetsfaltet" (Windows 11: Visa fler alternativ).'
Read-Host 'Tryck Enter for att stanga'
