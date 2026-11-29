$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

$conf = Get-Content "src-tauri/tauri.conf.json" | ConvertFrom-Json
$ver = $conf.version
$msixVer = "$ver.0"

$msixName       = "LumoLabs.LumoAssistant"
$msixPublisher  = "CN=04108CCC-62DB-4075-BE05-F846F3E2B44E"
$msixPubDisplay = "Lumo Labs"
$msixDisplay    = "Lumo Desktop"

$stage  = "$PWD\msix-staging"
$assets = "$stage\Assets"
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force -Path $assets | Out-Null

Copy-Item "src-tauri\target\release\lumo.exe" "$stage\lumo.exe"
if (Test-Path "src-tauri\target\release\WebView2Loader.dll") {
  Copy-Item "src-tauri\target\release\WebView2Loader.dll" "$stage\WebView2Loader.dll"
}

$src = [System.Drawing.Image]::FromFile("$PWD\lumo-icon.png")
$bg  = [System.Drawing.Color]::FromArgb(255, 14, 15, 20)
$specs = @(
  @{ f = "$assets\StoreLogo.png";         w = 50;  h = 50  },
  @{ f = "$assets\Square44x44Logo.png";   w = 44;  h = 44  },
  @{ f = "$assets\Square150x150Logo.png"; w = 150; h = 150 },
  @{ f = "$assets\Wide310x150Logo.png";   w = 310; h = 150 },
  @{ f = "$assets\SplashScreen.png";      w = 620; h = 300 },
  @{ f = "$PWD\Lumo-Store-300x300.png";   w = 300; h = 300 }
)

foreach ($s in $specs) {
  $bmp = New-Object System.Drawing.Bitmap $s.w, $s.h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.Clear($bg)
  $side = [Math]::Min($s.w, $s.h)
  $x = [int](($s.w - $side) / 2)
  $y = [int](($s.h - $side) / 2)
  $g.DrawImage($src, $x, $y, $side, $side)
  $bmp.Save($s.f, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}
$src.Dispose()

$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package
  xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap rescap">
  <Identity Name="$msixName" Publisher="$msixPublisher" Version="$msixVer" ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>$msixDisplay</DisplayName>
    <PublisherDisplayName>$msixPubDisplay</PublisherDisplayName>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources>
    <Resource Language="pt-BR" />
  </Resources>
  <Applications>
    <Application Id="Lumo" Executable="lumo.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements
        DisplayName="$msixDisplay"
        Description="Assistente de desktop leve com IA, musica, Lumo Ping e Watch Party."
        BackgroundColor="#0e0f14"
        Square150x150Logo="Assets\Square150x150Logo.png"
        Square44x44Logo="Assets\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\Wide310x150Logo.png" />
        <uap:SplashScreen Image="Assets\SplashScreen.png" BackgroundColor="#0e0f14" />
      </uap:VisualElements>
    </Application>
  </Applications>
  <Capabilities>
    <Capability Name="internetClient" />
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
"@

[System.IO.File]::WriteAllText("$stage\AppxManifest.xml", $manifest, (New-Object System.Text.UTF8Encoding $false))

$makeappx = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin\*\x64\makeappx.exe" |
  Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
if (-not $makeappx) { throw "makeappx.exe nao encontrado no Windows SDK." }

& $makeappx pack /d $stage /p "$PWD\Lumo-$ver-x64.msix" /o
if ($LASTEXITCODE -ne 0) { throw "makeappx falhou com codigo $LASTEXITCODE" }
Write-Host "MSIX gerado com sucesso: Lumo-$ver-x64.msix"
