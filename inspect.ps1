$ErrorActionPreference='SilentlyContinue'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$keys = 'HKLM:\SOFTWARE','HKLM:\SOFTWARE\WOW6432Node','HKCU:\Software'
$records = foreach($base in $keys){
 foreach($key in 'Microsoft\Windows\CurrentVersion\Uninstall','GOG.com\Games','Ubisoft\Launcher\Installs','Rockstar Games','EA Games','Electronic Arts\EA Games','Blizzard Entertainment'){
  Get-ItemProperty "$base\$key\*" | ForEach-Object {
   $dir = @($_.InstallLocation,$_.InstallDir,$_.InstallFolder,$_.Path,$_.'Install Dir') | Where-Object {$_ -match '^[A-Za-z]:[\\/]'} | Select-Object -First 1
   if($dir){[pscustomobject]@{dir=$dir;name=$_.DisplayName;publisher=$_.Publisher;key=$key;id=$_.PSChildName;exe=$_.exe}}
  }
 }
}
$start=@(Get-StartApps | Where-Object AppID -like '*!*')
$packages=foreach($pkg in Get-AppxPackage -PackageTypeFilter Main){
 $dir=$pkg.InstallLocation
 $game=Test-Path -LiteralPath "$dir\MicrosoftGame.config"
 if($game -or (Test-Path -LiteralPath "$dir\xboxservices.config") -or (Select-String -LiteralPath "$dir\AppxManifest.xml" -Pattern 'XboxLive|windows.gameExplorer|MicrosoftGame.config' -Quiet)){
  foreach($app in $start | Where-Object AppID -like "$($pkg.PackageFamilyName)!*"){
   [pscustomobject]@{dir=$dir;name=$app.Name;id=$app.AppID}
  }
 }
}
$shell=New-Object -ComObject WScript.Shell
$links=foreach($folder in 'DesktopDirectory','CommonDesktopDirectory','Programs','CommonPrograms'){
 Get-ChildItem -LiteralPath ([Environment]::GetFolderPath($folder)) -Filter *.lnk -Recurse | ForEach-Object {
  $lnk=$shell.CreateShortcut($_.FullName)
  if($lnk.TargetPath -match '^[A-Za-z]:\\.*\.exe$' -and !$lnk.Arguments){[pscustomobject]@{name=$_.BaseName;exe=$lnk.TargetPath}}
 }
}
$svc=Get-ItemPropertyValue HKLM:\SYSTEM\CurrentControlSet\Services\SunshineService ImagePath
$proc=Get-Process sunshine | Select-Object -First 1
[pscustomobject]@{drives=@([IO.DriveInfo]::GetDrives() | Where-Object {$_.IsReady -and $_.DriveType -in 'Fixed','Removable'} | ForEach-Object Name);records=@($records);packages=@($packages);start=$start;links=@($links);svc=$svc;running=$proc.Path;steam=(Get-ItemProperty HKCU:\Software\Valve\Steam).SteamPath} | ConvertTo-Json -Depth 5 -Compress
