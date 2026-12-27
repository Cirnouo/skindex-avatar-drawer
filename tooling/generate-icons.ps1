# One pixel map produces the popup mark and each toolbar size.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$iconDirectory = Join-Path $PSScriptRoot '../public/icons'
$fox = Get-Content -Raw (Join-Path $PSScriptRoot '../src/toolbar/fox.json') | ConvertFrom-Json -AsHashtable
$palette = $fox.colors
$face = $fox.rows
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
    if ($size -le 32) {
      # Keep a transparent keyline around the red badge on both toolbar themes.
      for ($y = 0; $y -lt $size; $y++) {
        for ($x = 0; $x -lt $size; $x++) {
          $pixel = $bitmap.GetPixel($x, $y)
          $gray = [int](0.2126 * $pixel.R + 0.7152 * $pixel.G + 0.0722 * $pixel.B)
          $dx = ($x + 0.5) / $scale - 12
          $dy = ($y + 0.5) / $scale - 12
          $radius = [Math]::Sqrt($dx * $dx + $dy * $dy)
          $color = [System.Drawing.Color]::FromArgb($pixel.A, $gray, $gray, $gray)
          if ($radius -lt 5) { $color = [System.Drawing.Color]::FromArgb(0, 0, 0, 0) }
          if ($radius -le 4) { $color = [System.Drawing.Color]::FromArgb(218, 48, 57) }
          if ([Math]::Abs($dx) -le 2.25 -and [Math]::Abs($dy) -lt 1) {
            $color = [System.Drawing.Color]::White
          }
          $bitmap.SetPixel($x, $y, $color)
        }
      }
      $bitmap.Save((Join-Path $iconDirectory "inactive-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    }
  } finally {
    $bitmap.Dispose()
  }
}
