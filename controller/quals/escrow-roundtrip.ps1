param([Parameter(Mandatory=$true)][ValidateSet('generate','verify')][string]$Operation,[Parameter(Mandatory=$true)][string]$Directory,[string]$ExpectedHash)
$ErrorActionPreference='Stop'
if($Directory -notlike '*jeqqi-escrow-qualification*'){throw 'Only a disposable escrow qualification directory is accepted.'}
$pfx=Join-Path $Directory 'synthetic.pfx';$password='SYNTHETIC_ONLY_fixture_pfx_password'
if($Operation -eq 'generate'){
 $rsa=[Security.Cryptography.RSACng]::new(3072)
 try{
  $request=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=JEQQI Synthetic Qualification',$rsa,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
  $certificate=$request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-1),[DateTimeOffset]::UtcNow.AddHours(1))
  try{
   [IO.File]::WriteAllBytes($pfx,$certificate.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$password))
   $parameters=$rsa.ExportParameters($false);$memory=[IO.MemoryStream]::new();$writer=[IO.BinaryWriter]::new($memory)
   try{foreach($value in @([uint32]0x31415352,[uint32]3072,[uint32]$parameters.Exponent.Length,[uint32]$parameters.Modulus.Length,[uint32]0,[uint32]0)){$writer.Write($value)};$writer.Write($parameters.Exponent);$writer.Write($parameters.Modulus);$writer.Flush();[IO.File]::WriteAllBytes((Join-Path $Directory 'public.blob'),$memory.ToArray())}finally{$writer.Dispose();$memory.Dispose()}
  }finally{$certificate.Dispose()}
 }finally{$rsa.Dispose()}
 return
}
$certificate=[Security.Cryptography.X509Certificates.X509Certificate2]::new($pfx,$password,[Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
$key=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($certificate);$plain=$null
try{
 $plain=$key.Decrypt([IO.File]::ReadAllBytes((Join-Path $Directory 'ciphertext.bin')),[Security.Cryptography.RSAEncryptionPadding]::OaepSHA256)
 $hash=[Security.Cryptography.SHA256]::Create();try{$actual=([BitConverter]::ToString($hash.ComputeHash($plain))).Replace('-','').ToLowerInvariant()}finally{$hash.Dispose()}
 if($actual -ne $ExpectedHash){throw 'Synthetic PFX escrow integrity mismatch.'}
}finally{if($plain){[Array]::Clear($plain,0,$plain.Length)};$key.Dispose();$certificate.Dispose()}
