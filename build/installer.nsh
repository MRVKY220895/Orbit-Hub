!macro customCheckAppRunning
  nsExec::ExecToLog 'taskkill /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 1500
  nsExec::ExecToLog 'taskkill /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 500
!macroend
