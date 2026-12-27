param($List)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
foreach($g in (Get-Content -LiteralPath $List -Raw -Encoding UTF8 | ConvertFrom-Json)){
 if(Test-Path -LiteralPath $g.out){continue}
 $img=$null
 $id=$g.artId
 $paths=@()
 if($id -and $g.cache){
  $paths+=@(Get-ChildItem -LiteralPath "$($g.cache)\$id" -File -Recurse -ErrorAction SilentlyContinue | Where-Object Name -Match '^library_(capsule|600x900).*jpg' | ForEach-Object FullName)
  $paths+="$($g.cache)\${id}_library_600x900.jpg"
 }
 foreach($file in 'cover.png','cover.jpg','folder.jpg','LargeLogo.png','Square480x480Logo.png','StoreLogo.png'){
  $paths+=Join-Path $g.dir $file
 }
 foreach($path in $paths){
  if(Test-Path -LiteralPath $path){try{$img=[Drawing.Image]::FromFile($path);break}catch{}}
 }
 if(!$img -and $id -and $g.online){
  try{
   $bytes=Invoke-WebRequest -UseBasicParsing -TimeoutSec 7 -Uri "https://cdn.cloudflare.steamstatic.com/steam/apps/$id/library_600x900.jpg"
   $stream=[IO.MemoryStream]::new([byte[]]$bytes.Content)
   $img=[Drawing.Image]::FromStream($stream)
  }catch{Write-Host "No CDN cover for $($g.name), using local fallback"}
 }
 if(!$img){
  try{$img=[Drawing.Icon]::ExtractAssociatedIcon($g.proof).ToBitmap()}catch{}
 }
 $bmp=[Drawing.Bitmap]::new(600,900)
 $ctx=[Drawing.Graphics]::FromImage($bmp)
 $ctx.Clear([Drawing.Color]::FromArgb(23,30,49))
 $ctx.InterpolationMode='HighQualityBicubic'
 $full=$img -and $img.Height/$img.Width -ge 1.35
 if($img){
  if($full){$ctx.DrawImage($img,0,0,600,900)}
  else{
   $w=[Math]::Min(460,$img.Width*3)
   $h=$w*$img.Height/$img.Width
   $ctx.DrawImage($img,[int](300-$w/2),[int](345-$h/2),[int]$w,[int]$h)
  }
  $img.Dispose()
 }
 if(!$full){
  $fmt=[Drawing.StringFormat]::new()
  $fmt.Alignment='Center'
  $font=[Drawing.Font]::new('Segoe UI',30,[Drawing.FontStyle]::Bold)
  $ctx.DrawString($g.name,$font,[Drawing.Brushes]::White,[Drawing.RectangleF]::new(20,600,560,290),$fmt)
  $font.Dispose()
  $fmt.Dispose()
 }
 $ctx.Dispose()
 $bmp.Save("$($g.out).tmp",[Drawing.Imaging.ImageFormat]::Png)
 $bmp.Dispose()
 Move-Item -LiteralPath "$($g.out).tmp" -Destination $g.out -Force
}
