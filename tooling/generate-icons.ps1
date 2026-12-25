# One pixel map produces the popup mark and each toolbar size.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$iconDirectory = Join-Path $PSScriptRoot '../public/icons'
$palette = [ordered]@{
  k = '#311f2d'
  o = '#f8792e'
  y = '#ffac49'
  w = '#fff6d9'
  c = '#ffc987'
  r = '#b74624'
}
$face = @(
  '................'
  '.kk..........kk.'
  '.koo........ook.'
  '.koyo......oyok.'
  '.krooorrrrooork.'
  '.kroooyyyyooork.'
  '.roooooooooooor.'
  '.oooooyyyyooooo.'
  '.ookkoyyyyokkoo.'
  '.wwkkoyyyyokkww.'
  '.wwwwooyyoowwww.'
  '..wwwwkkkkwwww..'
  '...cwwwkkwwwc...'
  '....ccwwwwcc....'
  '......cccc......'
  '................'
)
$svg = @(
  '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 16 16" shape-rendering="crispEdges">'
  '  <title>Pixel fox</title>'
  foreach ($symbol in $palette.Keys) {
    $path = for ($y = 0; $y -lt 16; $y++) {
      foreach ($run in [regex]::Matches($face[$y], "$symbol+")) {
        'M{0} {1}h{2}v1h-{2}Z' -f $run.Index, $y, $run.Length
      }
    }
    '  <path fill="{0}" d="{1}"/>' -f $palette[$symbol], ($path -join '')
  }
  '</svg>'
)
[System.IO.File]::WriteAllText((Join-Path $iconDirectory 'icon.svg'), ($svg -join "`n") + "`n", [System.Text.UTF8Encoding]::new($false))
foreach ($size in @(16, 32, 48, 128)) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size)
  try {
    $scale = $size / 16
    for ($y = 0; $y -lt $size; $y++) {
      for ($x = 0; $x -lt $size; $x++) {
        $symbol = [string]$face[[math]::Floor($y / $scale)][[math]::Floor($x / $scale)]
        if ($symbol -ne '.') {
          $bitmap.SetPixel($x, $y, [System.Drawing.ColorTranslator]::FromHtml($palette[$symbol]))
        }
      }
    }
    $bitmap.Save((Join-Path $iconDirectory "icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $bitmap.Dispose()
  }
}
