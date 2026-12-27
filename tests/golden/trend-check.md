### 磁盘与投递趋势

**根分区占用（近 12 次采样）**

used: `▁▁▂▂▃▄▅▅▆▇▇█` latest 23G · min 17.1 · max 23

**磁盘去向**

- 现在: /usr 8 (35%) · WebDAV 3.6 (16%) · tools 1.5 (7%) · 其他 9.9 (43%)

1. ✓ journald 限到 256M
2. ✓ rsyslog maxsize
3. ▶ sftpgo 轮转 — 验证中
4. · Docker daemon.json
