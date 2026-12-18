!macro customCheckAppRunning
  nsExec::Exec 'taskkill /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 1000
  nsExec::Exec 'taskkill /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 400
!macroend
