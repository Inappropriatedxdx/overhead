Unicode true
Target amd64-unicode
ManifestDPIAware true
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Overhead"
!define BUILT "..\target\x86_64-pc-windows-gnu\release"
!searchparse /file "..\Cargo.toml" 'version = "' VERSION '"'
Name "Overhead"
OutFile "..\dist\Overhead-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Overhead"
RequestExecutionLevel user
SetCompressor /SOLID lzma
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "Overhead"
VIAddVersionKey FileDescription "Overhead Setup"
VIAddVersionKey CompanyName "Mischief"
VIAddVersionKey LegalCopyright "Mischief (Inappropriatedxdx), MIT License"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey ProductVersion "${VERSION}"
!define MUI_ICON "..\app\icons\icon.ico"
!define MUI_UNICON "..\app\icons\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Overhead.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Italian"
LangString NotUndone ${LANG_ENGLISH} "Some settings could not be put back. Overhead stays installed so you can try again."
LangString NotUndone ${LANG_ITALIAN} "Alcune impostazioni non sono tornate come prima. Overhead resta installato, così puoi riprovare."
LangString Busy ${LANG_ENGLISH} "Overhead is still open. Close it from the tray icon and try again."
LangString Busy ${LANG_ITALIAN} "Overhead è ancora aperto. Chiudilo dall'icona vicino all'orologio e riprova."
LangString WebView ${LANG_ENGLISH} "Overhead needs WebView2, a free part of Windows from Microsoft. Open its download page?"
LangString WebView ${LANG_ITALIAN} "Overhead ha bisogno di WebView2, una parte gratuita di Windows. Apro la pagina di Microsoft per scaricarla?"

Function .onInit
  IfSilent plain
  InitPluginsDir
  File "/oname=$PLUGINSDIR\Overhead.exe" "${BUILT}\Overhead.exe"
  File "/oname=$PLUGINSDIR\WebView2Loader.dll" "${BUILT}\WebView2Loader.dll"
  ExecWait '"$PLUGINSDIR\Overhead.exe" --setup "$EXEPATH"' $0
  ${If} $0 == 0
    Quit
  ${EndIf}
  ${If} $0 == 10
    MessageBox MB_YESNO|MB_ICONQUESTION $(WebView) IDNO plain
    ExecShell "open" "https://go.microsoft.com/fwlink/p/?LinkId=2124703"
  ${EndIf}
  plain:
FunctionEnd

!macro FREE un
Function ${un}Free
  ${IfNot} ${FileExists} "$INSTDIR\Overhead.exe"
    Return
  ${EndIf}
  ExecWait '"$INSTDIR\Overhead.exe" --quit'
  StrCpy $1 0
  ${Do}
    ClearErrors
    FileOpen $2 "$INSTDIR\Overhead.exe" a
    ${IfNot} ${Errors}
      FileClose $2
      Return
    ${EndIf}
    IntOp $1 $1 + 1
    Sleep 250
  ${LoopUntil} $1 >= 40
  MessageBox MB_ICONEXCLAMATION $(Busy) /SD IDOK
  SetErrorLevel 3
  Abort
FunctionEnd
!macroend
!insertmacro FREE ""
!insertmacro FREE "un."

Section
  Call Free
  SetOutPath "$INSTDIR"
  File "${BUILT}\Overhead.exe"
  File "${BUILT}\WebView2Loader.dll"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\Overhead.lnk" "$INSTDIR\Overhead.exe"
  ${GetParameters} $0
  ${GetOptions} $0 "/DESKTOP=" $1
  ${If} $1 == "1"
    CreateShortcut "$DESKTOP\Overhead.lnk" "$INSTDIR\Overhead.exe"
  ${ElseIf} $1 == "0"
    Delete "$DESKTOP\Overhead.lnk"
  ${EndIf}
  WriteRegStr HKCU "${UN}" "DisplayName" "Overhead"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UN}" "Publisher" "Mischief"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\Overhead.exe"
  WriteRegStr HKCU "${UN}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UN}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKCU "${UN}" "EstimatedSize" $0
SectionEnd

Function un.onInit
  IfSilent plain
  ExecWait '"$INSTDIR\Overhead.exe" --remove' $0
  ${If} $0 == 0
    Quit
  ${EndIf}
  plain:
FunctionEnd

Section "Uninstall"
  Call un.Free
  ExecWait '"$INSTDIR\Overhead.exe" --undo-all' $0
  ${If} $0 != "0"
    MessageBox MB_ICONEXCLAMATION $(NotUndone) /SD IDOK
    SetErrorLevel 4
    Abort
  ${EndIf}
  Delete "$INSTDIR\Overhead.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Overhead.lnk"
  Delete "$DESKTOP\Overhead.lnk"
  RMDir /r "$TEMP\overhead-setup"
  RMDir "$LOCALAPPDATA\Overhead"
  DeleteRegKey HKCU "${UN}"
SectionEnd
