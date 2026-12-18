!macro customInit
  nsExec::ExecToLog 'taskkill /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 1000
  nsExec::ExecToLog 'taskkill /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 500
!macroend

!macro customUnInit
  nsExec::ExecToLog 'taskkill /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 500
!macroend
