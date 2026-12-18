!macro customInit
  ; 1. Cleanly close any running Orbit Hub instance
  nsExec::Exec '"$SYSDIR\taskkill.exe" /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 800
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 500
  ; 2. Bypass buggy electron-builder v26 old-uninstaller.exe completely
  ;    (Removes only program binaries in $INSTDIR; user data in %APPDATA%\orbit-hub is NEVER touched!)
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${UNINSTALL_APP_KEY}"
  RMDir /r "$INSTDIR"
!macroend

!macro customCheckAppRunning
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM "Orbit Hub.exe" /T'
  Pop $0
  Sleep 400
!macroend
