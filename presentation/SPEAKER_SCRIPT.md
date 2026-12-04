# Finite Field Lab · Speaker notes

**Running time 17:59**, including both films. The remainder of a 20-minute slot is available for questions.

Open `presentation/index.html` in Chrome or Safari. Use the arrow keys to navigate, **N** for notes, **P** for the presenter window and **F** for fullscreen. Press **Page Down** to advance when a video has keyboard focus. Both films play locally. Test the room audio before presenting.

Every slide shows its number in the bottom right corner. On the Contents slide, click a row to jump to that part. Slides B1–B4 come after Questions and are only for Q&A: press **End** to reach the last main slide, then the right arrow.

## Speaking order

| Slides | Presenter | Topic | Time on stage |
|---|---|---|---:|
| 1–7 | Hassan Tarhini | Opening, team, contents, platform overview, polynomial arithmetic and the Calculator | 3:40 |
| 8–11 | Husein Zahweh | AES S-box, cryptographic applications, Modulus explorer and the Lab Guide | 2:50 |
| 12–18 | Hussein Abbas | Lessons, Visual lab, Field Quest games and the product demo, including the 4:47 film | 7:56 |
| 19–22 | Ali Zahreddine | Student testing, including the 1:42 film, closing and Q&A | 3:33 |

## Slide cues

### 1. Finite Field Lab

**Hassan Tarhini** · 0:00–0:30

Imagine looking up one byte in the AES substitution table. The input is hexadecimal fifty-three. Find row five, then column three. There it is: ED. A table gives us the answer immediately. But if someone changes the input, or asks us to justify that entry, what would we actually do? That question is why we built Finite Field Lab. Keep these two bytes in mind. By the time we return to this table, we’ll be able to explain exactly what happened between them.

### 2. The team

**Hassan Tarhini** · 0:30–0:45

We are four EECE 455 students. I’m Hassan, and I’ll open with the platform and its arithmetic. Husein the S-box, the applications and the Lab Guide, Hussein Abbas the learning experience and our demo, and Ali closes with student testing.

### 3. Contents

**Hassan Tarhini** · 0:45–1:05

Here is our route. I’ll start with the platform itself and the arithmetic underneath it, ending in the Calculator. Husein covers the AES S-box, the cryptographic applications and our Lab Guide. Hussein Abbas shows the learning experience and our demo, and Ali closes with what happened when students tried the lab. Slide numbers are in the bottom right corner, so you can point us back to any slide during questions.

### 4. One platform, seven workspaces

**Hassan Tarhini** · 1:05–1:45

Before the mathematics, here is what we built. Finite Field Lab is one web platform with seven workspaces. A new learner starts on Home and follows seven guided lessons. The Calculator does the real arithmetic, from a four-element field up to 571 bits, and shows every step. The Visual lab turns the same operations into pictures, and Field Quest has three games. The Modulus explorer checks whether a polynomial can define a field, and Applications runs real cryptography on our engine. From any page, the Lab Guide answers questions about the platform. All of it sits on one Python engine. Let’s look at what that engine does.

### 5. Reading a byte as a polynomial

**Hassan Tarhini** · 1:45–2:15

Read the top row from left to right. Each position is the coefficient of one power of x. A one keeps that term, a zero drops it. So hexadecimal 53 and x to the sixth plus x to the fourth plus x plus one are two ways of writing one element. That is why hex, binary and polynomial input can share one parser, and the same encoding scales to the 163-bit field in the brief.

### 6. Multiplication chooses partial products

**Hassan Tarhini** · 2:15–2:55

To multiply 57 by 83, write out 57 times x, x squared, and so on. 83 has ones at positions zero, one and seven, so we XOR those three entries and get C1. Each entry is the previous one shifted left. When a shift leaves a ninth bit, as with AE, the engine XORs in the AES modulus 11B, which gives 47. Let me show you where a student sees this happen.

### 7. The Calculator shows every step

**Hassan Tarhini** · 2:55–3:40

This is where that arithmetic happens. Here is the same 57 times 83, in step view. Step three is the interesting one: the shift overflows x to the eighth, so the engine XORs in the modulus, and the panel marks that step in orange. You can play the steps as an animation, jump to the first changed bit, or switch to the full grid or the classic textbook table. Inputs can be hex, binary or a polynomial and are checked as you type. On the right is a 163-bit product, the field the brief asked for, with the same views. Any result can be copied, exported or shared as a link. Husein will now show where this arithmetic is used, starting with the AES S-box.

### 8. Where ED comes from

**Husein Zahweh** · 3:40–4:20

Now back to our opening question. The S-box first finds the inverse of 53 in the AES field. The lab runs Extended Euclid, gets CA, and checks it: 53 times CA is one. AES then applies a fixed affine transformation to the eight bits, which turns CA into ED. Below are the three values from our Applications tab. The S-box is one of four applications in the lab.

### 9. Real cryptography, on our engine

**Husein Zahweh** · 4:20–5:15

The S-box is one of four applications, and the other three work in much bigger fields. On the left is XTS-AES, the disk-encryption mode. Every block’s tweak is the previous tweak multiplied by x. When the top bit falls off, the lab highlights the XOR with 87 hex. In the middle is GHASH, the authentication part of AES-GCM. It folds each 128-bit block into a running value and multiplies by the hash key H. On the right are binary elliptic curves on the NIST B-163 curve: point doubling and addition, with the field operation of each formula labelled and the result verified on the curve. All of them call the same multiply, inverse and reduce you have just seen.

### 10. Is this polynomial a valid modulus?

**Husein Zahweh** · 5:15–5:50

Everything so far assumes the modulus is irreducible. The Modulus explorer checks that. Here we tried x to the eighth plus one. It is reducible: x plus one, times the polynomial with all eight lower terms, gives exactly x to the eighth plus one. Modulo this polynomial, two nonzero elements would multiply to zero, so it cannot define a field. The explorer shows the factors and the GCD checks it ran. For the AES polynomial, 11B, every check returns one, so it is irreducible. The last tool I’ll show helps students find their way around all of this.

### 11. The Lab Guide

**Husein Zahweh** · 5:50–6:30

The last tool is the Lab Guide, which sits on every page. On the left, a student looking at the multiplication clock asks why it has only fifteen hours. The guide answers in context and offers a button that opens the right page. When it gives a calculation, the numbers come from our own engine, not from the AI. On the right, someone tries to make it ignore its instructions. It refuses and suggests lab questions instead: it only answers about the platform, screens prompt-injection attempts, and tells users what is sent to OpenAI. Hussein Abbas will now show the learning side.

### 12. Seven lessons, one path

**Hussein Abbas** · 6:30–7:00

Now the learning side. The Lessons tab has seven lessons in order: foundations, addition, subtraction, reduction, multiplication, the inverse, and division with its cryptographic uses. They are split into twenty short sections with worked examples, interactive exercises and self-checks, and a progress bar shows where the student is. Let me open the addition lesson.

### 13. A first lesson in four bits

**Hussein Abbas** · 7:00–7:30

Here is the addition lesson. A learner flips one column and predicts the sum. Two matching ones cancel; two different bits leave a one. The question underneath asks why the answer still fits in the same width. That moves the student from ‘what did the screen print?’ to ‘which rule produced it?’ Next, the Visual lab turns the same rule into a picture.

### 14. The Visual lab draws the arithmetic

**Hussein Abbas** · 7:30–8:10

The Visual lab draws what the lesson describes. Bottom right is addition: B plus 6, column by column. Matching ones cancel, so the answer is D. Multiplication is harder to see, so we use a clock. GF(2⁴) has fifteen nonzero elements, and each one sits at an hour. One step clockwise multiplies by the generator. To multiply 8 by 9, find 8 at hour three and 9 at hour four, then move forward: three plus four is seven hours, and hour seven holds 7. Multiplication becomes adding hours. Students can type any A and B, or click an hour. Next, the same moves become games.

### 15. Field Quest: three ways to practise

**Hussein Abbas** · 8:10–8:45

Field Quest turns practice into three games. In Bit Vault, twelve levels ask the student to reach a vault code with real field moves: XOR a key, multiply by x, take an inverse, up to AES xtime and MixColumns. Bit Runner, which you’ll see next, asks for one move as a gate approaches. The Lightning Round is a quick quiz, with a timed mode and a practice mode without a timer, like this AES xtime question.

### 16. The same move opens a gate

**Hussein Abbas** · 8:45–9:15

The game asks for the same reasoning under time pressure. The robot carries a four-bit value. Here it carries one, the gate requires two, and the key is three. Try the XOR in your head. Only the two rightmost bits can change. The result is two, so the robot passes. In another round, multiplying by x might be the better move. The lesson gives students time to reason through a move. The game asks them to choose one as the gate approaches. Let’s see where the Lab Guide fits into that learning experience.

### 17. Following a learner through the lab

**Hussein Abbas** · 9:15–9:35

Watch for two moments in the demo. Early on, someone knows what they want to practise but doesn’t know where to find it. The Guide supplies a shortcut to the addition lesson. Later, the learner is looking directly at a multiplication clock and asks why it has fifteen positions when four bits give sixteen values. Now the Guide has a mathematical question in context. Between those moments you’ll see the lesson, the quiz feedback and Bit Runner. We’ll let the recording take it from here.

### 18. Product demo

**Hussein Abbas** · 9:35–14:26

Click Play and let the full 4:47 film run with sound. The duration is included in the slide timer. At the end, hand over to Ali: “You’ve seen our guided route. Ali recorded what happened when three students sat down with the lab.” If the room loses internet, the embedded film still plays from the local presentation package.

### 19. Three students tried the lab

**Ali Zahreddine** · 14:26–15:06

I recorded three students trying the lab. Ahmad is in CSE E1, Khalil is in fourth-year CCE and serves as secretary of the Cryptography Club at AUB, and Issa is in second-year mechanical engineering. They came to the sessions with different backgrounds. This short film brings the three recordings together. As you watch, notice what the camera lets you observe about using the product, and which questions about learning would need a different kind of test.

### 20. Student testing footage

**Ali Zahreddine** · 15:06–16:54

Click Play. Give the participants the floor for the full 1:42. At the end, pause briefly, then advance. If asked about a particular comment, replay the corresponding session and describe what the participant actually said.

### 21. How we would measure learning

**Ali Zahreddine** · 16:54–17:34

These sessions gave us examples of students using the lab. We didn’t collect a baseline score or a comparable task afterwards, so we can’t infer a learning gain from them. Here’s how I’d test that next. Give each participant a four-bit XOR problem before the lesson. Ask for a prediction and a reason, then let them practise. Finish with a fresh gate puzzle that uses different bits. Score both explanations with the same rule and record whether help was needed. That would distinguish getting a familiar answer from applying the idea in a new situation.

### 22. Questions

**Ali Zahreddine** · 17:34–17:59

Thank you. We began with a single entry in the AES table. We can now write its input as a polynomial, find its inverse, check it, and see the transformation that produces ED. Scan the QR code or use the link to open the workbench and try another byte. We’re happy to take questions. I can take questions about the student sessions. Hussein can speak to the learning experience, Husein to inversion and verification, and Hassan to the arithmetic engine.

## Backup slides (Q&A only)

### B1. Finding the inverse of 53

**Husein Zahweh**

Backup for questions about Extended Euclid. We want the element that multiplies 53 back to one. Extended Euclid starts with the modulus and the input and keeps dividing, tracking each remainder and a coefficient. Follow the shrinking remainders across the panel. When the remainder reaches one, the coefficient is the inverse: CA. The lab then multiplies CA by 53 and gets one, so the answer checks itself.

### B2. Checking the engine independently

**Husein Zahweh**

Backup for questions about correctness. How do we know these numbers are right? We compared the API with a separate reference implementation across six field sizes, from 163 to 571 bits. All ten thousand cases matched, and the project also passes its engine and API tests.

### B3. How a calculation reaches the screen

**Hassan Tarhini**

Backup for questions about the architecture. A calculation starts in the workbench. The API checks the request and parses the notation before dispatching it. Some inputs are wider than the selected field; reducing first makes their field meaning explicit. The engine then performs one of six operations: add, subtract, reduce, multiply, invert, or divide. The response includes the answer and the requested trace. One learner can inspect a single transition, another can scan the whole table, and both are looking at the same computation. Inverse and division also return a multiplication check. Husein will show what that check actually proves.

### B4. The cost of recording an inverse

**Husein Zahweh**

Backup for questions about performance. The cost of an inverse depends on what we ask the engine to return. These are measured times for the fully traced algorithm. Each pair shows ten trials for sparse operands and ten for dense operands at a given field degree. Sparse means comparatively few coefficients are set. At 571 bits the dense runs averaged about 134 milliseconds, compared with about 48 for sparse runs. At 239 bits the ordering reverses slightly, which is a good reason to read these as sample measurements. The timings describe this reference run. An untraced implementation or another machine can give different values.
