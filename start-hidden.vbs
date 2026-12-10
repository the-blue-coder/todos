' Starts the local server in the background, without a console window (used at Windows startup).
Set shell = CreateObject("WScript.Shell")
shell.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
shell.Run "node --env-file=.env server.js", 0, False
