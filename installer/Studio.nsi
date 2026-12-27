Unicode true
ManifestDPIAware true
RequestExecutionLevel user
CRCCheck force
AllowSkipFiles off
SetCompressor /SOLID lzma
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"

!define APP "Matr Studio"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MatrStudio"
!define WEBVIEW_KEY "Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define MUI_ICON "${ICON_PATH}"
!define MUI_UNICON "${ICON_PATH}"
Name "${APP} ${VERSION}"
OutFile "${SETUP}"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
InstallDirRegKey HKCU "${UNINSTALL_KEY}" "InstallLocation"
BrandingText "${APP}  ·  ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=2052 "ProductName" "${APP}"
VIAddVersionKey /LANG=2052 "FileDescription" "${APP} 安装程序"
VIAddVersionKey /LANG=2052 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=2052 "LegalCopyright" "Matr Studio · 第三方许可见 ThirdPartyNotices.txt"

Var IsUpdate
Var StagedClient
Var Retries

!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipOnUpdate
!define MUI_WELCOMEPAGE_TEXT "此向导将在当前 Windows 账户下安装 Matr Studio。$\r$\n$\r$\n请先退出正在运行的 Matr Studio。已有的模型、工作流和作品将会保留。"
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipOnUpdate
!define MUI_COMPONENTSPAGE_NODESC
!insertmacro MUI_PAGE_COMPONENTS
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipOnUpdate
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_PAGE_CUSTOMFUNCTION_PRE SkipOnUpdate
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!insertmacro MUI_PAGE_FINISH

!define MUI_UNCONFIRMPAGE_TEXT_TOP "将移除应用程序和快捷方式，保留本地模型、设置、工作流和作品。"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"

Function SkipOnUpdate
    ${If} $IsUpdate == 1
        Abort
    ${EndIf}
FunctionEnd

Function .onInit
    SetShellVarContext current
    ${IfNot} ${RunningX64}
        MessageBox MB_OK|MB_ICONSTOP "请使用 64 位 Windows 安装 Matr Studio。" /SD IDOK
        SetErrorLevel 2
        Quit
    ${EndIf}
    ; Microsoft EdgeUpdate publishes the system-wide runtime in the 32-bit view.
    SetRegView 32
    ReadRegStr $0 HKLM "${WEBVIEW_KEY}" "pv"
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
        ReadRegStr $0 HKCU "${WEBVIEW_KEY}" "pv"
    ${EndIf}
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
        MessageBox MB_YESNO|MB_DEFBUTTON2|MB_ICONEXCLAMATION "缺少 Microsoft Edge WebView2 运行时。是否打开微软官方下载页面？请安装后重新运行此安装程序。" /SD IDNO IDNO no_browser
        ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/#download"
        no_browser:
        SetErrorLevel 3
        Quit
    ${EndIf}
    SetRegView 64
    ${GetParameters} $0
    ClearErrors
    ${GetOptions} $0 "/UPDATE" $1
    ${IfNot} ${Errors}
        StrCpy $IsUpdate 1
        SetAutoClose true
    ${EndIf}
FunctionEnd

Section "Matr Studio 主程序" Main
    SectionIn RO
    SetOutPath "$INSTDIR"
    ; Stage on the same volume. A locked client or failed extraction leaves the
    ; installed executable intact. Never terminate another process.
    GetTempFileName $StagedClient "$INSTDIR"
    File "/oname=$StagedClient" "${CLIENT}"
    StrCpy $Retries 30
    replace_client:
        System::Call 'kernel32::MoveFileExW(w "$StagedClient", w "$INSTDIR\${APP}.exe", i 9) i.r0'
        ${If} $0 == 0
            ${If} $Retries > 0
                IntOp $Retries $Retries - 1
                Sleep 500
                Goto replace_client
            ${EndIf}
            MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "无法更新程序文件。请完全退出 Matr Studio 并确认目录可写，然后重试。" /SD IDCANCEL IDRETRY replace_client
            Delete "$StagedClient"
            SetErrorLevel 4
            Abort
        ${EndIf}
    File "/oname=ThirdPartyNotices.txt" "${NOTICES}"
    WriteUninstaller "$INSTDIR\Uninstall.exe"
    CreateShortcut "$SMPROGRAMS\${APP}.lnk" "$INSTDIR\${APP}.exe"
    WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "${APP}"
    WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
    WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\${APP}.exe"
    WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
    WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
    WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
    WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section /o "创建桌面快捷方式"
    CreateShortcut "$DESKTOP\${APP}.lnk" "$INSTDIR\${APP}.exe"
    WriteRegDWORD HKCU "${UNINSTALL_KEY}" "DesktopShortcut" 1
SectionEnd

Function .onInstSuccess
    ${If} $IsUpdate == 1
    ${AndIfNot} ${Silent}
        Exec '"$INSTDIR\${APP}.exe"'
    ${EndIf}
FunctionEnd

Section "Uninstall"
    SetRegView 64
    SetShellVarContext current
    retry_uninstall:
    ClearErrors
    Delete "$INSTDIR\${APP}.exe"
    ${If} ${Errors}
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "请先退出 Matr Studio，然后重试。" /SD IDCANCEL IDRETRY retry_uninstall
        SetErrorLevel 4
        Abort
    ${EndIf}
    Delete "$INSTDIR\ThirdPartyNotices.txt"
    Delete "$INSTDIR\Uninstall.exe"
    ReadRegStr $0 HKCU "${UNINSTALL_KEY}" "InstallLocation"
    ${If} $0 == $INSTDIR
        ReadRegDWORD $1 HKCU "${UNINSTALL_KEY}" "DesktopShortcut"
        ${If} $1 == 1
            Delete "$DESKTOP\${APP}.lnk"
        ${EndIf}
        Delete "$SMPROGRAMS\${APP}.lnk"
        DeleteRegKey HKCU "${UNINSTALL_KEY}"
    ${EndIf}
    ; Only remove the directory if it is empty. Never remove user data.
    RMDir "$INSTDIR"
SectionEnd
