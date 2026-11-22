---
trigger: always_on
---
# Interactive Questioning & Grill-Me Rule

Whenever any skill, workflow, `/grill-me` interview, or agent asks the user clarifying, planning, or architectural questions:

1. **Multiple-Choice First:** Present concrete, high-signal multiple-choice options wherever the question has bounded strategic or technical choices (use `ask_question` whenever available).
2. **Absolute Best Recommendation First:** Place the strongest engineering/product option first, explicitly marked `(Recommended)`, grounded in technical rigor rather than convenience.
3. **Custom Response Always Available:** Ensure every question allows a custom free-text response (`Other` in `ask_question`, or an explicit custom-answer option in text).
4. **High-Leverage Only:** Ask only decisions that materially shape architecture, scope, interfaces, or verification; never pad with trivial questions.
