$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$docx = Join-Path $root 'output\documentacion\Documentacion-entrega-Bombones-El-Principe.docx'
$qa = Join-Path $root 'output\documentacion\qa-pages'
New-Item -ItemType Directory -Force -Path $qa | Out-Null
$pdf = Join-Path $qa 'manual-completo.pdf'
$word = $null
$doc = $null
try {
    $word = New-Object -ComObject Word.Application
    $word.Visible = $false
    $word.DisplayAlerts = 0
    $word.ScreenUpdating = $false
    $doc = $word.Documents.Open($docx, $false, $false)
    $pages = $doc.ComputeStatistics(2)
    $doc.Save()
    $doc.ExportAsFixedFormat($pdf, 17)
    for ($page = 1; $page -le $pages; $page++) {
        $pagePdf = Join-Path $qa ("page-{0:D2}.pdf" -f $page)
        $doc.ExportAsFixedFormat($pagePdf, 17, $false, 0, 3, $page, $page)
    }
    Write-Output "PAGES=$pages"
    Write-Output "PDF=$pdf"
}
finally {
    if ($doc) { $doc.Close($false) }
    if ($word) { $word.Quit() }
    if ($doc) { [Runtime.InteropServices.Marshal]::ReleaseComObject($doc) | Out-Null }
    if ($word) { [Runtime.InteropServices.Marshal]::ReleaseComObject($word) | Out-Null }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
