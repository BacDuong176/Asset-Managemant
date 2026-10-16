!macro customInstall
  DetailPrint "Khoi tao thu muc co so du lieu ITAM..."
  CreateDirectory "$INSTDIR\database"

  ${IfNot} ${FileExists} "$INSTDIR\database\itam.db"
    ${If} ${FileExists} "$INSTDIR\resources\app\prisma\dev.db"
      CopyFiles /SILENT "$INSTDIR\resources\app\prisma\dev.db" "$INSTDIR\database\itam.db"
    ${EndIf}
    ${If} ${FileExists} "$INSTDIR\prisma\dev.db"
      CopyFiles /SILENT "$INSTDIR\prisma\dev.db" "$INSTDIR\database\itam.db"
    ${EndIf}
  ${EndIf}

  DetailPrint "Cap quyen truy cap co so du lieu C:\Program Files\ITAM\database..."
  ExecWait 'icacls "$INSTDIR\database" /grant *S-1-5-32-545:(OI)(CI)M /T'
  ExecWait 'icacls "$INSTDIR\database" /grant Everyone:(OI)(CI)M /T'
!macroend

