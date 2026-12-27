param([string]$Target,[string]$InputFile,[string]$Before,[string]$After,[int]$Port,[switch]$Service)
$ErrorActionPreference='Stop'
if([IO.Path]::GetExtension($Target) -ne '.json'){throw 'Expected a JSON target'}
if((Get-FileHash -LiteralPath $Target).Hash -ne $Before){throw 'Sunshine configuration changed during review'}
$data=[IO.File]::ReadAllBytes($InputFile)
$doc=[Text.Encoding]::UTF8.GetString($data).TrimStart([char]0xfeff) | ConvertFrom-Json
if($doc.apps -isnot [array]){throw 'Invalid applications'}
$tmp="$Target.$([guid]::NewGuid()).tmp"
$backup="$Target.$([DateTime]::UtcNow.Ticks).bak"
try{
 [IO.File]::WriteAllBytes($tmp,$data)
 if((Get-FileHash -LiteralPath $tmp).Hash -ne $After){throw 'Staged data changed'}
 if((Get-FileHash -LiteralPath $Target).Hash -ne $Before){throw 'Concurrent edit'}
 [IO.File]::Replace($tmp,$Target,$backup)
 if((Get-FileHash -LiteralPath $Target).Hash -ne $After){throw 'Verification failed'}
}finally{if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp}}
if($Service -and (Get-Service SunshineService).Status -eq 'Running'){
 try{
  function Test-SunshineIdle {
   $info=[xml]([Net.WebClient]::new().DownloadString("http://127.0.0.1:$Port/serverinfo"))
   return ($info.root.currentgame -eq '0' -and $info.root.state -eq 'SUNSHINE_SERVER_FREE')
  }
  if((Test-SunshineIdle) -and (Test-SunshineIdle)){
   Restart-Service SunshineService -ErrorAction Stop
   exit 0
  }
 }catch{Write-Warning $_}
}
exit 2

