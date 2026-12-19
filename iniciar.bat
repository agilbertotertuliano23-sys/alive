@echo off
rem Alive · servidor local na porta 18930 (aberto na rede para testar no celular)
cd /d "%~dp0"
start "" http://localhost:18930/
"C:\Users\agilb\AppData\Local\Programs\Python\Python312\python.exe" -m http.server 18930 --bind 0.0.0.0
