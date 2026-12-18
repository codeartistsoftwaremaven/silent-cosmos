@echo off
setlocal
title Silent Cosmos - Local
pushd "%~dp0"
echo Open http://127.0.0.1:4186/ in your browser. Keep this window open while playing.
python serve.py
if errorlevel 1 pause
popd
