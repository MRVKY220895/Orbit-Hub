!macro customInit
  nsExec::Exec '"$SYSDIR\taskkill.exe" /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 800
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 400
!macroend

!macro customCheckAppRunning
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 400
!macroend
