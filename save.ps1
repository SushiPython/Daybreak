param([string]$Target,[string]$InputFile,[string]$Before,[string]$After,[int]$Port,[string]$Mode)
$ErrorActionPreference='Stop'
$argsList=@('-NoProfile','-ExecutionPolicy','Bypass','-File',"`"$PSScriptRoot\commit.ps1`"","`"$Target`"","`"$InputFile`"",$Before,$After,$Port)
if($Mode -eq 'service'){$argsList+='-Service'}
$admin=([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrator')
$options=@{FilePath="$PSHOME\powershell.exe";ArgumentList=$argsList;Wait=$true;PassThru=$true;WindowStyle='Hidden'}
if(!$admin -and ($Target.StartsWith("$env:ProgramFiles\",[StringComparison]::OrdinalIgnoreCase) -or $Mode -eq 'service')){$options.Verb='RunAs'}
exit (Start-Process @options).ExitCode
