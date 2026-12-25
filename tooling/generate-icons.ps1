# Deterministic raster exports of the original four-tile SVG artwork.
Add-Type -AssemblyName System.Drawing
$iconDirectory = Join-Path $PSScriptRoot '../public/icons'
foreach ($iconSize in @(16, 32, 48, 128)) {
  $bitmap = New-Object System.Drawing.Bitmap($iconSize, $iconSize)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#172B35'))
  $mintBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#90DFBF'))
  $amberBrush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#F3BC6D'))
  $scale = $iconSize / 16
  foreach ($tile in @(@(3, 3), @(9, 3), @(3, 9))) {
    $graphics.FillRectangle($mintBrush, [int]($tile[0] * $scale), [int]($tile[1] * $scale), [int](4 * $scale), [int](4 * $scale))
  }
  $graphics.FillRectangle($amberBrush, [int](9 * $scale), [int](9 * $scale), [int](4 * $scale), [int](4 * $scale))
  $bitmap.Save((Join-Path $iconDirectory "icon-$iconSize.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose()
  $bitmap.Dispose()
  $mintBrush.Dispose()
  $amberBrush.Dispose()
}
