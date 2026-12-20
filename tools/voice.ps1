# Run under Windows PowerShell 5.1 with Chinese offline voices installed. Render to files only.
$ErrorActionPreference='Stop'
$folder=Join-Path $PSScriptRoot '../app/build/voice'
New-Item -ItemType Directory -Force $folder | Out-Null
$lines=[ordered]@{bid0='不叫';bid1='一分';bid2='两分';bid3='三分';pass='不出';skip='要不起';triple='三个';three1='三带一';three2='三带一对';straight='顺子';pairs='连对';plane='飞机';plane1='飞机带翅膀';plane2='飞机带对';four2='四带二';four22='四带两对';bomb='炸弹';rocket='王炸';hu='胡啦';zimo='自摸';chi='吃';peng='碰';gang='杠';check='将军';draw='流局'}
$ranks='三 四 五 六 七 八 九 十 勾 圈 凯 尖 二 小王 大王'.Split()
for($i=0;$i -lt 15;$i++){
    $lines["single$($i+3)"]=$ranks[$i]
    if($i -lt 13){$lines["pair$($i+3)"]='对'+$ranks[$i]}
}
$i=0
foreach($suit in '万','筒','条'){
    foreach($rank in '一二三四五六七八九'.ToCharArray()){
        $lines["mj$i"]=[string]$rank+$suit
        $i++
    }
}
foreach($honor in '东风','南风','西风','北风','红中','发财','白板'){$lines["mj$i"]=$honor;$i++}
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$cls=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$streamType=[Windows.Media.SpeechSynthesis.SpeechSynthesisStream,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$wait=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0].MakeGenericMethod($streamType)
foreach($sex in 'm','f'){
    $voice=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
    $id=if($sex -eq 'm'){'Kangkang'}else{'Yaoyao'}
    $voice.Voice=$cls::AllVoices | Where-Object DisplayName -Like "*$id*"
    $voice.Voice.DisplayName
    foreach($entry in $lines.GetEnumerator()){
        $voice.Options.SpeakingRate=if($entry.Value.Length -gt 2){1.36}else{1.17}
        $task=$wait.Invoke($null,@($voice.SynthesizeTextToStreamAsync($entry.Value+'！')))
        $stream=$task.GetAwaiter().GetResult()
        $in=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
        $file=[IO.File]::Create([IO.Path]::GetFullPath((Join-Path $folder "$($sex)_$($entry.Key).wav")))
        try{$in.CopyTo($file)} finally {$file.Dispose();$in.Dispose();$stream.Dispose()}
    }
    $voice.Dispose()
}
