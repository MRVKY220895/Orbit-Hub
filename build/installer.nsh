!macro customInit
  ; Close any running Orbit Hub instance cleanly BEFORE NSIS checks for running processes
  nsExec::ExecToLog 'taskkill /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 1200
  nsExec::ExecToLog 'taskkill /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 400
!macroend
