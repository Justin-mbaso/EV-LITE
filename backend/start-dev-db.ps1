param(
  [switch]$SelfTest
)

$ErrorActionPreference = "Stop"

function Normalize-MongoUri {
  param([AllowEmptyString()][string]$Value)

  if ($null -eq $Value) { return "" }
  return [regex]::Replace($Value, '^[\s\uFEFF]+|[\s\uFEFF]+$', '')
}

function Test-MongoUriScheme {
  param([AllowEmptyString()][string]$Value)

  return $Value.StartsWith("mongodb://", [StringComparison]::OrdinalIgnoreCase) -or
    $Value.StartsWith("mongodb+srv://", [StringComparison]::OrdinalIgnoreCase)
}

function Read-MongoUri {
  param([scriptblock]$InputReader = { Read-Host -Prompt "Paste the isolated development MongoDB URI" })

  return [string](& $InputReader)
}

function Get-RedactionValues {
  param([string]$MongoUri)

  $values = New-Object 'System.Collections.Generic.List[string]'
  $values.Add($MongoUri)

  $credentialsMatch = [regex]::Match($MongoUri, '(?i)^mongodb(?:\+srv)?://(?<userinfo>[^@/?#]+)@')
  if ($credentialsMatch.Success) {
    $rawUserInfo = $credentialsMatch.Groups["userinfo"].Value
    $decodedUserInfo = [Uri]::UnescapeDataString($rawUserInfo)
    foreach ($info in @($rawUserInfo, $decodedUserInfo)) {
      if ($info.Length -gt 0) { $values.Add($info) }
      $separator = $info.IndexOf(":")
      if ($separator -ge 0) {
        $user = $info.Substring(0, $separator)
        $password = $info.Substring($separator + 1)
        foreach ($part in @($user, $password)) {
          if ($part.Length -gt 0) {
            $values.Add($part)
            $values.Add([Uri]::EscapeDataString($part))
          }
        }
      }
    }
  }

  $authorityMatch = [regex]::Match($MongoUri, '(?i)^mongodb(?:\+srv)?://(?:[^@/?#]+@)?(?<authority>[^/?#]+)')
  if ($authorityMatch.Success) {
    $authority = $authorityMatch.Groups["authority"].Value
    foreach ($hostEntry in ($authority -split ',')) {
      $hostEntry = $hostEntry.Trim()
      if ($hostEntry.Length -eq 0) { continue }
      $values.Add($hostEntry)
      if ($hostEntry.StartsWith("[")) {
        $endBracket = $hostEntry.IndexOf("]")
        if ($endBracket -gt 0) { $values.Add($hostEntry.Substring(0, $endBracket + 1)) }
      } else {
        $colon = $hostEntry.LastIndexOf(":")
        if ($colon -gt 0) { $values.Add($hostEntry.Substring(0, $colon)) }
        else { $values.Add($hostEntry) }
      }
    }
  }

  return @($values | Where-Object { $_ } | Sort-Object -Unique | Sort-Object Length -Descending)
}

function Invoke-SelfTest {
  $syntheticUri = "mongodb+srv://synthetic-user:synthetic-pass@example.invalid/evliter_dev"
  $syntheticInput = ([char]0xFEFF) + " `t" + $syntheticUri + " `r`n"
  $inputReader = { return $syntheticInput }
  $captured = Read-MongoUri -InputReader $inputReader
  $normalized = Normalize-MongoUri $captured
  if (-not [string]::Equals($normalized, $syntheticUri, [StringComparison]::Ordinal)) {
    throw "Self-test failed: terminal input did not preserve the complete URI while trimming edge whitespace."
  }
  Write-Host "PASS: terminal input captures the complete synthetic URI and trims only edge whitespace/BOM."

  $standardUri = "mongodb://synthetic-user:synthetic-pass@example.invalid:27017/evliter_dev"
  if (-not (Test-MongoUriScheme $standardUri) -or -not (Test-MongoUriScheme $syntheticUri)) {
    throw "Self-test failed: a supported MongoDB URI scheme was rejected."
  }
  if (Test-MongoUriScheme "https://example.invalid") {
    throw "Self-test failed: a non-MongoDB URI scheme was accepted."
  }
  Write-Host "PASS: URI validation accepts mongodb:// and mongodb+srv:// and rejects other schemes."
}

if ($SelfTest) {
  Invoke-SelfTest
  return
}

Write-Host "Provide the isolated development URI. It will be visible in this terminal while entered."
$rawInput = $null
try {
  $rawInput = Read-MongoUri
} catch {
  Write-Host "Could not read the MongoDB URI. The backend was not started."
  $global:LASTEXITCODE = 1
  return
}

$mongoUri = Normalize-MongoUri $rawInput
$rawInput = $null
if ([string]::IsNullOrWhiteSpace($mongoUri)) {
  $mongoUri = $null
  Write-Host "No URI entered. The backend was not started."
  $global:LASTEXITCODE = 1
  return
}

if (-not (Test-MongoUriScheme $mongoUri)) {
  $mongoUri = $null
  Write-Host "Invalid MongoDB URI scheme. It must begin with mongodb:// or mongodb+srv://. The backend was not started."
  $global:LASTEXITCODE = 1
  return
}

$redactions = Get-RedactionValues $mongoUri
$hadMongoUri = Test-Path Env:MONGODB_URI
$previousMongoUri = $env:MONGODB_URI
$hadMongoDb = Test-Path Env:MONGODB_DB
$previousMongoDb = $env:MONGODB_DB
$hadNodeEnv = Test-Path Env:NODE_ENV
$previousNodeEnv = $env:NODE_ENV
$hadDotenvConfigPath = Test-Path Env:DOTENV_CONFIG_PATH
$previousDotenvConfigPath = $env:DOTENV_CONFIG_PATH
$hadDotenvConfigOverride = Test-Path Env:DOTENV_CONFIG_OVERRIDE
$previousDotenvConfigOverride = $env:DOTENV_CONFIG_OVERRIDE
$exitCode = 0

try {
  $env:MONGODB_URI = $mongoUri
  $env:MONGODB_DB = "evliter_dev"
  $env:NODE_ENV = "development"
  $env:DOTENV_CONFIG_PATH = Join-Path $PSScriptRoot ".env.development.local"
  Remove-Item Env:DOTENV_CONFIG_OVERRIDE -ErrorAction SilentlyContinue

  & npm.cmd run dev:watch 2>&1 | ForEach-Object {
    $line = $_.ToString()
    $line = [regex]::Replace($line, '(?i)mongodb(?:\+srv)?://\S+', '[REDACTED MongoDB URI]')
    foreach ($value in $redactions) {
      $line = $line.Replace($value, "[REDACTED]")
    }
    Write-Host $line
  }
  if ($null -ne $LASTEXITCODE) { $exitCode = $LASTEXITCODE }
} finally {
  if ($hadMongoUri) { $env:MONGODB_URI = $previousMongoUri } else { Remove-Item Env:MONGODB_URI -ErrorAction SilentlyContinue }
  if ($hadMongoDb) { $env:MONGODB_DB = $previousMongoDb } else { Remove-Item Env:MONGODB_DB -ErrorAction SilentlyContinue }
  if ($hadNodeEnv) { $env:NODE_ENV = $previousNodeEnv } else { Remove-Item Env:NODE_ENV -ErrorAction SilentlyContinue }
  if ($hadDotenvConfigPath) { $env:DOTENV_CONFIG_PATH = $previousDotenvConfigPath } else { Remove-Item Env:DOTENV_CONFIG_PATH -ErrorAction SilentlyContinue }
  if ($hadDotenvConfigOverride) { $env:DOTENV_CONFIG_OVERRIDE = $previousDotenvConfigOverride } else { Remove-Item Env:DOTENV_CONFIG_OVERRIDE -ErrorAction SilentlyContinue }

  $mongoUri = $null
  $previousMongoUri = $null
  $redactions = $null
  Remove-Variable rawUserInfo, decodedUserInfo, user, password, value -ErrorAction SilentlyContinue
}

$global:LASTEXITCODE = $exitCode
