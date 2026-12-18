!macro customCheckAppRunning
  ; Gracefully ask Orbit Hub to close, wait 1.5s for Chromium/IndexedDB flush, then ensure all helper processes exit cleanly
  nsExec::ExecToLog 'taskkill /IM "Orbit Hub.exe" /T'
  Sleep 1500
  nsExec::ExecToLog 'taskkill /F /IM "Orbit Hub.exe" /T'
  Sleep 500
!macroend
