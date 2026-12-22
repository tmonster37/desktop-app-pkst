param([Parameter(Mandatory)][ValidateSet('A','B','None')]$Image)
Set-Location "$PSScriptRoot/.."
@{A='Tgmt_0368';B='Tgmt_0392';None='none'}[$Image] | Set-Content .runtime/test-image.txt
