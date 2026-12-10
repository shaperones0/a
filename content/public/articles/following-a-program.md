---
id: following-a-program
slug: following-a-program
title: Following a program
lang: en
summary: Trace a changing value and use a boundary case to check your reasoning.
---

When a program changes a value repeatedly, write down the value after each step. A short trace shows exactly where your prediction and the program's behavior diverge.

## Trace a running total

The loop adds only positive entries to the total. Before you read on, predict the value printed by this example.

```python
changes = [3, -2, 4]
total = 0

for change in changes:
    if change > 0:
        total += change

print(total)
```

The total starts at zero, becomes three, stays at three, and finishes at seven. The condition makes the decision at each step.

## Try a boundary case

Change the list to `[0, -2]`. Follow the condition twice, and compare the result with your prediction. Then try an empty list. Both cases print zero, for different reasons.

### Keep the trace small

- Start with a case you can run in your head.
- Write down only the variables that affect the outcome.
- Check the first step where your prediction changes.
