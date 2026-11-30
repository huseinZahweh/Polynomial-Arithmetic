# Finite Field Lab: Speaker Script

EECE 455 · Project 3 · Target length **16:25** (main slides) + Q&A.

**Open the deck:** `presentation/index.html` in Chrome. Keys: → / Space next · ← back · **F** fullscreen · **N** notes drawer (rehearsal) · **P** presenter window (put it on your laptop screen, the deck on the projector) · **E** edit text.

## Who speaks, and for how long

| Presenter | Time |
| :--- | ---: |
| Hussein Abbas | 4:15 |
| Hassan Tarhini | 4:05 |
| Husein Zahweh | 3:35 |
| Ali Zahreddine | 4:10 |
| All | 0:20 |

## Slide plan

| # | Slide | Presenter | Time | Ends at |
| ---: | :--- | :--- | ---: | ---: |
| 1 | Finite Field Lab | Hussein Abbas | 0:20 | 0:20 |
| 2 | Why cryptography needs a different arithmetic | Hussein Abbas | 0:45 | 1:05 |
| 3 | The brief and what we delivered | Hussein Abbas | 0:50 | 1:55 |
| 4 | Team and milestones | Hussein Abbas | 0:25 | 2:20 |
| 5 | An element is a row of bits | Hussein Abbas | 0:40 | 3:00 |
| 6 | Add equals subtract equals XOR, then reduce | Hussein Abbas | 0:45 | 3:45 |
| 7 | Shift-and-XOR multiplication | Hassan Tarhini | 0:45 | 4:30 |
| 8 | Worked example: 57 times 83 = C1 | Hassan Tarhini | 0:55 | 5:25 |
| 9 | The backend: one request, seven stages | Hassan Tarhini | 0:45 | 6:10 |
| 10 | Inverse by Extended Euclid (Table 4.7) | Husein Zahweh | 0:55 | 7:05 |
| 11 | Division, self-verification and speed | Husein Zahweh | 0:45 | 7:50 |
| 12 | The platform: six sections | Ali Zahreddine | 0:35 | 8:25 |
| 13 | Every step, three ways to read it | Ali Zahreddine | 0:30 | 8:55 |
| 14 | Live demo | Ali Zahreddine | 2:30 | 11:25 |
| 15 | Real cryptography on our engine | Husein Zahweh | 0:45 | 12:10 |
| 16 | Learn it: lessons and the modulus explorer | Husein Zahweh | 0:30 | 12:40 |
| 17 | Final iteration: guide, game, any-size input | Hassan Tarhini | 0:55 | 13:35 |
| 18 | What the literature says | Hassan Tarhini | 0:45 | 14:20 |
| 19 | Where we stand against existing tools | Husein Zahweh | 0:40 | 15:00 |
| 20 | How we know it is correct | Ali Zahreddine | 0:35 | 15:35 |
| 21 | Limitations and next steps | Hussein Abbas | 0:30 | 16:05 |
| 22 | Thank you, questions | All | 0:20 | 16:25 |

## Before you start (checklist)

- [ ] Open https://finite-field-lab.onrender.com/workbench/ in a second tab **5 minutes early** (the free Render plan sleeps; the first load can take ~60 s).
- [ ] Backup ready: `python run.py` works locally, and `deliverables/Finite-Field-Lab-Demo.mp4` opens.
- [ ] Deck in fullscreen (**F**); presenter window (**P**) on the laptop screen; press **Start** on its timer.
- [ ] Browser zoom at 100% for the demo tab.

## Script, slide by slide

### 1. Finite Field Lab
*Hussein Abbas · 0:20*

Good morning. We are Hussein, Hassan, Husein and Ali, and this is the Finite Field Lab, our Project 3 on polynomial arithmetic in GF(2^m). The strip at the bottom is the real modulus of our main field, GF(2^163): 164 coefficients, only five of them set. In the next 16 minutes we will show the math, how we built it, a live demo, and what the research says about where it fits.

### 2. Why cryptography needs a different arithmetic
*Hussein Abbas · 0:45*

Why do we need a special arithmetic? Two problems. First, overflow: 200 plus 100 is 300, which no longer fits in a byte. Second, and worse, normal modular math loses information: modulo 256, 2 times 128 is zero, so 2 has no inverse, and a cipher step without an inverse cannot be decrypted. Finite fields fix both. In GF(2^8) every result stays 8 bits, every non-zero element has an inverse, and addition is just XOR, with no carries. That is exactly why AES, XTS, GCM and binary elliptic curves use these fields.

### 3. The brief and what we delivered
*Hussein Abbas · 0:50*

Here is the project brief on the left and what we delivered on the right. The brief asked for GF(2^163); it is our default field, and we support 13 fields in total. It asked for six operations; all six are there, and each shows its steps. It asked that the design extend to 233, 239, 283, 409 and 571 bits; those fields are built in, and adding another is one registry entry. And binary and hex input; we added polynomial notation, live validation and operands of any size. The numbers on the right summarise the scale: 15 API endpoints, 664 automated tests, a 10,000-case independent audit, and a literature review with 86 verified sources.

### 4. Team and milestones
*Hussein Abbas · 0:25*

We split the work into milestones. I did Milestone 1: the field registry, the converters, and addition, subtraction and reduction. Hassan did Milestone 2, the Shift-and-XOR multiplication and the backend, and later the final iteration: the Lab Guide, the game and any-size input. Husein did Milestone 3, inverse and division with verification, and Milestone 6, the step popups, the lessons and the applications. Ali did Milestones 4 and 5: the web workbench, the visualizers and the integration testing. Each of us presents the part we built.

### 5. An element is a row of bits
*Hussein Abbas · 0:40*

Here is how we store a field element. A polynomial over GF(2) has coefficients that are only 0 or 1, so we store it as a row of bits: bit i says whether x to the i is present. The byte 0x57 is 0 1 0 1 0 1 1 1, which is x^6 + x^4 + x^2 + x + 1. In code, every polynomial is just a Python integer used as a bitmask. To build a field we reduce modulo an irreducible polynomial m(x), the polynomial version of a prime. Because it cannot be factored, every non-zero element has an inverse. For AES it is 0x11B.

### 6. Add equals subtract equals XOR, then reduce
*Hussein Abbas · 0:45*

Addition is the easiest operation. Because 1 plus 1 is 0 in GF(2), adding two elements is a bitwise XOR: 57 XOR 83 is D4. There are no carries, and subtraction is exactly the same operation. When a result is too long, we reduce it: XOR a shifted copy of m(x) until the degree drops below m. For example x^8 becomes x^4 + x^3 + x + 1, which is 1B. On the right is our registry of 13 fields: the textbook fields 2 to 8, including AES, and the six NIST and SEC fields. Their moduli have only three or five terms, which is what keeps reduction cheap.

### 7. Shift-and-XOR multiplication
*Hassan Tarhini · 0:45*

Milestone 2 is multiplication. The idea: a times b is the XOR of a times x^i for every 1-bit of b. Multiplying by x is just a left shift, and if the top bit m overflows, we XOR m(x) to bring it back into the field. The code is this short loop: if the current bit of b is 1, add the partial product into the result, then shift t and reduce if needed. The cost is O(m^2) bit operations. We keep two tables like the textbook: Table 1 records every shift and reduction, Table 2 the partial products we add. There are two code paths: a fast one, and a traced one that feeds the step views.

### 8. Worked example: 57 times 83 = C1
*Hassan Tarhini · 0:55*

Here is the textbook example, 57 times 83 in the AES field, computed by our engine. b is 83, so its bits 0, 1 and 7 are set. Each row shifts t left once. At i equals 2 and 4 the shift overflows, so we XOR m(x): those are the amber rows. The teal rows are where the bit of b is 1, so we add t into the running sum: 57, then F9, then at bit 7 we add 38 and get C1. So 57 times 83 is C1, which is x^7 + x^6 + 1. It used 3 partial products and 2 reductions, and it matches Stallings Chapter 4 exactly. The platform shows this same table live.

### 9. The backend: one request, seven stages
*Hassan Tarhini · 0:45*

The backend is FastAPI. The browser sends one request to /api/calculate, and the server runs seven stages: Pydantic validates the field, the operation and the input size; the parser reads hex, binary or polynomial and reports the exact position of any error; inputs that are too long are reduced first; we dispatch to one of the six operations; we time it; for inverse and division we verify the answer by multiplying back; and we return JSON with all three notations, every step and a share token. In total there are 15 endpoints. And errors explain themselves: asking for the inverse of zero returns a 400 together with the Euclid table that shows why.

### 10. Inverse by Extended Euclid (Table 4.7)
*Husein Zahweh · 0:55*

Milestone 3 is the inverse, using the Extended Euclidean Algorithm in the same Table 4.7 layout as Stallings. We start with A equal to the modulus, 11B, and B equal to our input, 95. Each step divides, gets a quotient Q, and updates both rows. The rows always keep the Bezout identity: A times m(x) plus B times b(x) equals the current remainder. When B3 reaches 1, B2 is the inverse. Here it takes 3 iterations: the inverse of 95 is 8A. Every inverse is then verified live: 95 times 8A mod m(x) gives 1. And zero has no inverse; we catch that at step 0 and show the table instead of a crash.

### 11. Division, self-verification and speed
*Husein Zahweh · 0:45*

Division reuses both algorithms: a divided by b is a times the inverse of b. Stage 1 uses Table 4.7 to find the inverse, and stage 2 multiplies with Shift-and-XOR. For example C1 divided by 83 gives back 57, the inverse of our earlier example. Every answer is verified automatically: for an inverse we check b times b-inverse equals 1, for division we check quotient times b equals a, and the user sees a green badge. On the right is our benchmark: even at 571 bits, with dense operands, an inverse takes about 70 milliseconds in pure Python, so it feels instant.

### 12. The platform: six sections
*Ali Zahreddine · 0:35*

Milestones 4 and 5 turned the engine into a platform. There are six sections. The Calculator handles all 13 fields and traces every step. Lessons is a seven-lesson study guide, starting from the definition of a Galois field. The Visual lab lets you tap bits and watch small fields animate. Field Quest is a learning game. The Modulus explorer tests whether a polynomial is irreducible and shows the proof. And Applications runs real cryptography on our engine. On every page there is also the Lab Guide, a chat assistant. Let me show you it live.

### 13. Every step, three ways to read it
*Ali Zahreddine · 0:30*

The heart of the platform is that every calculation shows its work, in three ways. Step view, on the left, puts the previous step next to the current one and colours what changed: shifted, reduced, added. The All steps grid lists every step as a card. And the Classic table, on the right, is the textbook layout: Table 1 for the shifts and Table 2 for the partial products. Milestone 6 added popups that explain how each value was calculated, and an inspector for very long values in the 571-bit fields.

### 14. Live demo
*Ali Zahreddine · 2:30*

DEMO, about two and a half minutes. Before presenting, open the [live Calculator](https://finite-field-lab.onrender.com/workbench/#calculator) in a separate tab. Switch to that tab for the demo. 1) Click the Chapter 4 preset: 57 times 83 equals C1; point at the step view and press Next twice. 2) Click the Chapter 5 preset, then select Classic table to show Table 4.7. Point out that the inverse of 95 is 8A and that the result is verified. 3) Switch the field to GF(2^163), press Random operands, then Multiply: a 163-bit product in milliseconds. 4) Type 5G into operand A: the box turns red and says G at position 2 is not a hex digit. 5) Open Applications, AES S-box, byte 53: inverse CA, output ED. 6) Open Ask the guide and type 57 times 83 in GF(2^8): it answers with the real engine and offers a button to open the tables. If anything fails, use the local server or the demo video in the deliverables folder. Then come back to the slides.

### 15. Real cryptography on our engine
*Husein Zahweh · 0:45*

Milestone 6 connects the arithmetic to real standards in the Applications tab. XTS-AES, used for disk encryption, multiplies a tweak by x in GF(2^128) for each block, and the platform highlights the XOR with 0x87 when it overflows. Binary ECC on the NIST B-163 curve does point doubling, point addition and an ECDH key exchange, all using our division, multiplication and XOR, and each point is verified to lie on the curve. GCM's GHASH computes the authentication tag in GF(2^128). And the AES S-box: byte 53, its inverse is CA, and after the affine step we get ED, exactly as in FIPS 197.

### 16. Learn it: lessons and the modulus explorer
*Husein Zahweh · 0:30*

We wanted students to learn the material, not only get answers. The Lessons section has seven lessons. Lesson 1.1 starts with the formal definition of a Galois field, then XOR, reduction, Shift-and-XOR, Euclid, division and the standards, each with self-check questions. The Modulus explorer answers: can this polynomial build a field? For x^8 + 1 it says no, and shows the proof: it factors as x + 1 times a degree-7 polynomial. And the Visual lab lets you tap bits and watch the algorithms animate in small fields.

### 17. Final iteration: guide, game, any-size input
*Hassan Tarhini · 0:55*

In the final iteration I added three things. First, the Lab Guide, a chat assistant on every page. It answers navigation and concept questions from 73 curated entries, it computes exactly with our engine, so 57 times 83 is a real calculation, and its buttons take you to the right page. An optional AI mode only answers when the knowledge base is unsure, grounded in that same content. Second, Field Quest: 12 puzzle levels where every move is a real field operation, the par is the true minimum found by breadth-first search, plus a 60-second quiz. Third, operands of any size: up to about 4 million bits, validated as you type, and reduced in linear time, in under a tenth of a second.

### 18. What the literature says
*Hassan Tarhini · 0:45*

We wrote a full literature review: an integrative review of 86 sources, every one verified by DOI or by opening it. Four findings matter for us. One: the algorithms are mature; every fast method in software, hardware or even quantum circuits is a regrouping of the same shift, XOR and reduce. Two: binary fields are still essential. AES, XTS and GCM use them, and in 2025 NIST selected HQC, a post-quantum scheme built on binary polynomials. Three: NIST deprecated binary elliptic curves in 2023, for interoperability, not because they were broken, so we teach binary ECC as legacy. Four: students learn by doing, and AI tutors help only with guardrails, which shaped our guide and our game.

### 19. Where we stand against existing tools
*Husein Zahweh · 0:40*

How do we compare with existing tools? MATLAB stops at GF(2^16) and gives results only. Web calculators like MiniWebtool and the University of New Brunswick calculator stop at 6 or 8 bits. SageMath and the galois Python library handle any size, but you have to write code, and they do not explain anything. The closest published tool, AESvisual, covers only AES, and its own evaluation recorded students saying it did not explain the multiplication and addition over GF(2^8). Among the tools we reviewed, ours is the only one that combines cryptographic sizes with step-by-step explanation and a learning layer.

### 20. How we know it is correct
*Ali Zahreddine · 0:35*

How do we know the answers are right? First, 664 automated tests: unit tests on the engine, API tests, and Playwright tests that drive a real browser. Second, an independent audit tool that checks 10,000 random cases against a separate implementation. Third, every inverse and every division verifies itself live by multiplying back. We also reproduce the textbook vectors from Stallings chapters 4 and 5 and the FIPS 197 S-box exactly. The code is split into three layers, engine, API and frontend. And on every push, GitHub Actions reruns the tests, the 10,000-case audit, which must have zero failures, and the browser tests.

### 21. Limitations and next steps
*Hussein Abbas · 0:30*

We want to be honest about limits. Our code is educational, so it is not constant-time: it skips zero bits and branches on overflow, which leaks timing, and must never protect real secrets. We have not yet measured learning outcomes with students. And binary ECC is now legacy, which we say on the platform. Next steps follow directly: a pre-test and post-test study with EECE 455 students, a post-quantum demo of HQC-style arithmetic, and a constant-time mode shown side by side with the traced one, so students can see why production code looks different.

### 22. Thank you, questions
*All · 0:20*

To sum up: we built every required operation for GF(2^163) and the other standard fields, made every step visible, tied it to real standards, and checked it thoroughly. Thank you. We are happy to take questions. (If questions come, press the right arrow for the backup answers.)

### 23. Backup: likely questions (1) (backup)
*Whoever is asked · only if asked*

Backup answers. Addition: coefficients mod 2, 1+1=0. Irreducible: otherwise zero divisors, e.g. x^8+1 = (x+1)(x^7+...+1), so no inverses. Correctness: self-verification, 664 tests, 10,000-case audit, textbook vectors. Complexity: O(m^2) bit operations; about 70 ms for a 571-bit inverse in pure Python.

### 24. Backup: likely questions (2) (backup)
*Whoever is asked · only if asked*

Backup answers. Deprecation: SP 800-186 deprecated binary curves for interoperability; binary fields remain in AES, XTS, GCM and HQC. Safety: not constant-time, educational only. AI guide: knowledge base first, real engine for math, AI only as a grounded fallback. Python ints: arbitrary precision, native XOR and shift.
