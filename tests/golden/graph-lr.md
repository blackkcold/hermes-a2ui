## 校验流水线（LR 方向 · 并行边 · 自环）

**校验流水线**

- **输入** (webhook)
- **校验** (规则集)
- **输出** (12 条)
- **审计日志**

- in → chk
- chk → out (通过)
- chk → out (补全)
- chk → audit (留痕)
- audit → audit (轮转)
- audit → chk (反查)
