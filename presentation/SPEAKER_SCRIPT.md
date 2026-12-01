# Finite Field Lab · Speaker notes

**Running time 17:25**, including both films. The remainder of a 20-minute slot is available for questions.

Open `presentation/index.html` in Safari. Use the arrow keys to navigate, **N** for notes, **P** for the presenter window and **F** for fullscreen. Press **Page Down** to advance when a video has keyboard focus. Both films play locally. Test the room audio before presenting.

## Speaking order

| Slides | Presenter | Topic | Time on stage |
|---|---|---|---:|
| 1–4 | Hasan Tarhini | Opening question, polynomial arithmetic and engine design | 3:30 |
| 5–8 | Husein Zahweh | Inversion, AES, performance and verification | 3:15 |
| 9–12 | Hussein Abbas | Learning experience and product demo, including the 4:47 film | 6:58 |
| 13–16 | Ali Zahreddine | Student testing, including the 1:42 film, closing and Q&A | 3:42 |

## Slide cues

### 1. Finite Field Lab

**Hasan Tarhini** · 0:00–0:42

Imagine looking up one byte in the AES substitution table. The input is hexadecimal fifty-three. Find row five, then column three. There it is: ED. A table gives us the answer immediately. But if someone changes the input, or asks us to justify that entry, what would we actually do? That question is why we built Finite Field Lab. Keep these two bytes in mind. By the time we return to this table, we’ll be able to explain exactly what happened between them.

### 2. Reading a byte as a polynomial

**Hasan Tarhini** · 0:42–1:39

Read the top row from left to right. The first position is the coefficient of x to the seventh. It is zero, so that term disappears. The next position is one, so keep x to the sixth. Repeat that for the remaining six positions and you get the expression below. Hexadecimal 53 and this polynomial are two ways of writing one element. That is why binary strings, hex, and polynomial input can share a parser. The brief called for a 163-bit field. We use the same representation there, changing the field modulus and the number of available positions.

### 3. Multiplication chooses partial products

**Hasan Tarhini** · 1:39–2:40

The second operand tells us which entries to use. Hexadecimal 83 in binary has three ones, at positions zero, one, and seven. So take the first, second, and last highlighted entries and XOR them together. The answer is C1. To generate the row, each new value is the preceding one multiplied by x. Most of the time that’s one shift. But shifting AE leaves a ninth bit, so the engine XORs the intermediate value with the AES modulus, 11B. That produces 47 and keeps the field element eight bits wide. Both the selection and the reduction appear in the trace.

### 4. How a calculation reaches the screen

**Hasan Tarhini** · 2:40–3:30

A calculation starts in the workbench. The API checks the request and parses the notation before dispatching it. Some inputs are wider than the selected field; reducing first makes their field meaning explicit. The engine then performs one of six operations: add, subtract, reduce, multiply, invert, or divide. The response includes the answer and the requested trace. One learner can inspect a single transition, another can scan the whole table, and both are looking at the same computation. Inverse and division also return a multiplication check. Husein will show what that check actually proves.

### 5. Finding the inverse of 53

**Husein Zahweh** · 3:30–4:25

We want the field element that multiplies fifty-three back to one. Extended Euclid starts with the modulus and the input. It repeatedly divides one polynomial by the next, keeping the remainder and a coefficient that expresses that remainder in terms of the starting pair. Follow the shrinking hex remainders across the panel. Reaching one tells us the pair is relatively prime. At that point the coefficient of the input is CA. The verifier multiplies CA by 53 in the AES field. The result is one. Division reuses that same operation by multiplying the numerator by the denominator’s inverse.

### 6. Where ED comes from

**Husein Zahweh** · 4:25–5:11

Now we can answer the question from our opening slide. The S-box first takes the multiplicative inverse in the AES byte field. We have just checked that inverse. AES then applies a fixed affine transformation to the eight bits, combining rotated copies with XOR and adding the constant 63 in hex. That second operation changes CA to ED. Look below: these are the three values returned by our application. For zero, AES defines the inverse step separately. The same screen lets a student change the input or open the trace that produced the middle value.

### 7. The cost of recording an inverse

**Husein Zahweh** · 5:11–6:03

The cost of an inverse depends on what we ask the engine to return. These are measured times for the fully traced algorithm. Each pair shows ten trials for sparse operands and ten for dense operands at a given field degree. Sparse means comparatively few coefficients are set. At 571 bits the dense runs averaged about 134 milliseconds, compared with about 48 for sparse runs. At 239 bits the ordering reverses slightly, which is a good reason to read these as sample measurements. The timings describe this reference run. An untraced implementation or another machine can give different values.

### 8. Checking the engine independently

**Husein Zahweh** · 6:03–6:45

An identity check catches many mistakes. An independent implementation can catch a shared mistake that both the computation and its own verifier repeat. Our audit compared the API with a separate reference across six field sizes. There were two thousand multiplication cases, fifteen hundred each for five other operations, and five hundred validation cases. All ten thousand matched their expected outcome. The project also passed 665 engine and API tests. That gives us a basis for the numbers shown in the workbench. Hussein Abbas will take us into the addition lesson to show how a student can try the same arithmetic.

### 9. A first lesson in four bits

**Hussein Abbas** · 6:45–7:32

Here’s a smaller version of the learning problem. In the top exercise a learner can change one column and predict what that change does to the sum. Two matching ones cancel. Two different bits leave a one. In the question underneath, the learner has to explain why the answer still fits in the same width. That moves the question from ‘what did the screen print?’ to ‘which rule produced it?’ There are seven lessons in the lab, but we’ll follow this one idea into a different setting.

### 10. The same move opens a gate

**Hussein Abbas** · 7:32–8:17

The game asks for the same reasoning under time pressure. The robot carries a four-bit value. Here it carries one, the gate requires two, and the key is three. Try the XOR in your head. Only the two rightmost bits can change. The result is two, so the robot passes. In another round, multiplying by x might be the better move. The lesson gives students time to reason through a move. The game asks them to choose one as the gate approaches. Let’s see where the Lab Guide fits into that learning experience.

### 11. Following a learner through the lab

**Hussein Abbas** · 8:17–8:52

Watch for two moments in the demo. Early on, someone knows what they want to practise but doesn’t know where to find it. The Guide supplies a shortcut to the addition lesson. Later, the learner is looking directly at a multiplication clock and asks why it has fifteen positions when four bits give sixteen values. Now the Guide has a mathematical question in context. Between those moments you’ll see the lesson, the quiz feedback and Bit Runner. We’ll let the recording take it from here.

### 12. Product demo

**Hussein Abbas** · 8:52–13:43

Click Play and let the full 4:47 film run with sound. The duration is included in the slide timer. At the end, hand over to Ali: “You’ve seen our guided route. Ali recorded what happened when three students sat down with the lab.” If the room loses internet, the embedded film still plays from the local presentation package.

### 13. Three students tried the lab

**Ali Zahreddine** · 13:43–14:26

I recorded three students trying the lab. Ahmad is in CSE E1, Khalil is in fourth-year CCE and serves as secretary of the Cryptography Club at AUB, and Issa is in second-year mechanical engineering. They came to the sessions with different backgrounds. This short film brings the three recordings together. As you watch, notice what the camera lets you observe about using the product, and which questions about learning would need a different kind of test.

### 14. Student testing footage

**Ali Zahreddine** · 14:26–16:14

Click Play. Give the participants the floor for the full 1:42. At the end, pause briefly, then advance. If asked about a particular comment, replay the corresponding session and describe what the participant actually said.

### 15. How we would measure learning

**Ali Zahreddine** · 16:14–17:00

These sessions gave us examples of students using the lab. We didn’t collect a baseline score or a comparable task afterwards, so we can’t infer a learning gain from them. Here’s how I’d test that next. Give each participant a four-bit XOR problem before the lesson. Ask for a prediction and a reason, then let them practise. Finish with a fresh gate puzzle that uses different bits. Score both explanations with the same rule and record whether help was needed. That would distinguish getting a familiar answer from applying the idea in a new situation.

### 16. Questions

**Ali Zahreddine** · 17:00–17:25

Thank you. We began with a single entry in the AES table. We can now write its input as a polynomial, find its inverse, check it, and see the transformation that produces ED. The link opens the workbench so you can try another byte. We’re happy to take questions. I can take questions about the student sessions. Hussein can speak to the learning experience, Husein to inversion and verification, and Hasan to the arithmetic engine.

### 17. Field scope and design limits

**Husein Zahweh** · backup only

Use only in Q&A. The default field in the assignment is GF(2¹⁶³). The six operations are add, subtract, reduce, multiply, inverse and divide. Binary field demonstrations also include AES, XTS, GHASH and binary elliptic curves. The branch decisions and teaching traces make this implementation unsuitable for protecting secrets. The Guide’s generated explanations can make mistakes. Check a numerical claim against the exact computation.

### 18. Evidence behind the figures

**Husein Zahweh** · backup only

Supporting material in the repository: docs/milestones/MILESTONE3_EXPLAINED.md contains the full benchmark table, benchmarks/benchmark_gf2m.py reproduces it, and tools/independent_audit.py implements the audit. See deliverables/Polynomial-Arithmetic-Report.pdf for the project-level results and student sessions. The literature review is in Related_Findings/related_findings_and_literature_review.md.
