# Literature Review: Polynomial Arithmetic in $GF(2^m)$: Algorithms, Cryptographic Applications, and Educational Tools

**Project:** Finite Field Lab, EECE 455 Cryptography and Network Security, Project 3 (Polynomial Arithmetic)
**Review type:** Integrative literature review, with source verification following the academic-research-skills (ARS) deep-research protocol
**Coverage:** 1960 to 2026 (foundational works plus research, standards, books, and platforms from 2023 to 2026)
**Last updated:** November 2026

---

## Abstract

This review surveys the literature behind the Finite Field Lab, an educational platform for arithmetic in binary finite fields $GF(2^m)$. It synthesizes 79 sources, including foundational and recent textbooks, peer-reviewed papers, preprints, international standards, and comparable software platforms. They are organized around four questions:

1. The algorithms for representing elements, reduction, multiplication, inversion, and irreducibility testing.
2. The cryptographic systems built on binary fields and their current standing.
3. Implementation and side-channel concerns.
4. What existing platforms and learning-science research imply for teaching this material.

Five findings shape the project:

- **The algorithms are mature.** Efficient $GF(2^m)$ arithmetic is well established, and recent work continues to optimize it for FPGAs and even for quantum circuits.
- **Binary fields remain central to cryptography.** They underpin symmetric cryptography (AES, XTS-AES, GCM). Binary polynomial arithmetic also appears in HQC, the code-based scheme NIST selected for standardization in 2025.
- **Binary elliptic curves are now legacy.** NIST deprecated them in SP 800-186 (2023).
- **No reviewed platform combines scale with explanation.** Comparable platforms either stop at small fields (GF(2^6) to GF(2^16)), compute without showing steps, or, like AESvisual, cover only GF(2^8). AESvisual's own evaluation found that students wanted GF(2^8) multiplication explained step by step.
- **Learning research favors active engagement.** Worked examples, retrieval practice, well-designed gamification, and course-specific, guard-railed AI assistants all support learning.

The review compares the Finite Field Lab with eight comparable platforms and identifies five research gaps, each mapped to a feature of the platform.

---

## 1. Introduction and Scope

Finite fields with $2^m$ elements are the arithmetic layer beneath much of modern cryptography: AES byte operations, the tweak and authentication computations of disk and network encryption modes, binary elliptic curves, and error-correcting codes used in post-quantum schemes (Daemen & Rijmen, 2002; Hankerson et al., 2004; Paar et al., 2024; Stallings, 2020). The EECE 455 assignment asks for software that performs modulo reduction, inversion, addition, subtraction, multiplication, and division in $GF(2^{163})$, extensible to $m \in \{233, 239, 283, 409, 571\}$, with binary and hexadecimal input and output. Building such software well, and making it teach rather than merely compute, draws on mathematics, algorithm engineering, standards, security, and education research.

This review addresses four guiding questions:

- **RQ1 (Algorithms):** Which algorithms implement $GF(2^m)$ arithmetic, and what are their trade-offs?
- **RQ2 (Applications):** Where are binary fields used in cryptography, and what is their current status in the standards?
- **RQ3 (Implementation security):** Which implementation concerns apply, and how do they affect an educational tool?
- **RQ4 (Pedagogy and platforms):** What do comparable platforms offer, and what does learning research recommend for an interactive learning platform?

## 2. Method

**Review form.** This is an integrative review, the form the ARS deep-research skill recommends for its literature-review mode: it builds a framework from sources of different kinds (theory, algorithms, standards, empirical education studies, software) and documents how they were found and checked. It is not a systematic review. There is no registered protocol, no dual screening, and no formal risk-of-bias assessment, so it should not be read as an exhaustive census of the field.

**Sources searched.**
- Bibliographic databases: Crossref, OpenAlex, Semantic Scholar, and the arXiv API.
- Web search for recent work (2023 to 2026) and for comparable platforms.
- Publisher catalogs (Springer, Cambridge University Press, CRC Press, Pearson).
- Standards bodies (NIST Computer Security Resource Center, IEEE Standards Association, SECG).
- The course materials in `Guidelines/` (Stallings chapters 4, 5, 6, 10, and 12).

**Search terms** combined *binary field*, *GF(2^m)*, *polynomial basis*, *modular reduction*, *carry-less multiplication*, *Karatsuba multiplier*, *multiplicative inverse*, *irreducibility test*, *elliptic curve over binary fields*, *XTS*, *GCM*, *HQC*, *code-based cryptography*, *algorithm visualization*, *AES visualization tool*, *finite field calculator*, *worked examples*, *gamification*, *educational chatbot*, and *generative AI tutor*.

**Inclusion criteria.** A source was included if it:
- defines or analyzes an algorithm the platform implements or discusses,
- specifies a standard the platform reproduces,
- reports evidence about a teaching technique the platform uses, or
- is a platform that teaches or computes finite-field arithmetic, and so competes with this project.

Foundational sources were kept regardless of age. For fast-moving topics (standards status, post-quantum cryptography, AI in education), the most recent authoritative source was preferred.

**Verification.** Every reference was checked using the ARS source-verification tiers:
- **Tier 0:** the exact title and first author were matched against Semantic Scholar or OpenAlex.
- **Tier 1:** each DOI was resolved, with title and authors confirmed against Crossref.
- **Tier 2:** sources without a DOI (web platforms, a technical report) were checked by web search or by opening the page.

The specific claims this review makes about sources were checked against the abstracts or full texts, and those about platforms against the live pages, in November 2026. The audit trail and the corrections it produced are in Appendix B.

---

## 3. Mathematical Foundations

A finite field of order $q$ exists if and only if $q = p^n$ for a prime $p$ and $n \ge 1$, and all fields of the same order are isomorphic (Lidl & Niederreiter, 1994, 1996). For $p = 2$, the field $GF(2^m)$ is realized as $GF(2)[x]/\langle m(x) \rangle$, where $m(x)$ is an irreducible polynomial of degree $m$. Elements are polynomials of degree below $m$ with coefficients in $\{0, 1\}$, or equivalently $m$-bit strings. Irreducibility is exactly what makes every nonzero element invertible, the same role primality plays for integers modulo $p$ (Shoup, 2008; Stallings, 2020).

The standard references divide by audience:

- **Comprehensive mathematical treatments:** Lidl and Niederreiter (1996), *Finite Fields*, and its textbook companion (1994). The *Handbook of Finite Fields* (Mullen & Panario, 2013) is the modern encyclopedic reference.
- **Algorithm-oriented presentations:** Shoup (2008) and von zur Gathen and Gerhard (2013), covering polynomial arithmetic, gcd computation, and factorization with complexity analyses.
- **Cryptography texts aimed at engineering students:** Stallings (2020), the course textbook, and Paar and Pelzl (2010) both introduce $GF(2^m)$ through the polynomial basis, XOR addition, and reduction modulo $m(x)$. The 2024 second edition of Paar's text (Paar et al., 2024) keeps this treatment and adds a chapter on post-quantum cryptography.

Stallings' Table 4.7 presentation of the Extended Euclidean Algorithm is the direct model for the platform's inverse trace. The Handbook of Applied Cryptography (Menezes et al., 1996) bridges the two traditions: it collects the field algorithms, including inversion and irreducibility testing, in pseudocode suitable for implementation.

**Synthesis.** The mathematics is settled. The design choices that matter for a learning platform are therefore about *representation and presentation*. The polynomial basis, used by every source above for teaching and by the standards for interoperability, makes each operation visible at the level of individual bits. That is why the platform shows binary, hexadecimal, and polynomial forms side by side.

---

## 4. Algorithms for $GF(2^m)$ Arithmetic (RQ1)

### 4.1 Addition and subtraction

In characteristic 2, addition and subtraction coincide and reduce to bitwise XOR, an $O(m)$ operation with no carries (Lidl & Niederreiter, 1994; Stallings, 2020). This property is the root of the hardware efficiency discussed in Section 5.4.

### 4.2 Modular reduction

Reduction modulo $m(x)$ is cheap when $m(x)$ is sparse. The NIST and SECG fields deliberately use **trinomials** ($x^m + x^k + 1$) or **pentanomials** (five terms), such as $x^{163} + x^7 + x^6 + x^3 + 1$ (Certicom Research, 2010; National Institute of Standards and Technology [NIST], 2013).

Schroeppel et al. (1995) showed how a trinomial allows reduction with a few shifts and XORs per machine word. Hankerson et al. (2000) generalized word-level *fast reduction* to the NIST polynomials, so that reducing a $2m$-bit product costs a small constant number of word operations per output word.

Textbooks present the one-term-at-a-time schoolbook method (Stallings, 2020), which is ideal for showing each cancellation but quadratic for long inputs. The platform uses both:
- the schoolbook steps as the visible trace;
- a block-folding variant of word-level reduction for operands of arbitrary length, which gives the same remainder in linear time.

### 4.3 Multiplication

**Software.** The textbook **Shift-and-XOR** (shift-and-add) method processes the multiplier bit by bit, multiplying the running value by $x$ (a left shift, plus a conditional XOR with $m(x)$ on overflow) and accumulating partial products (Paar & Pelzl, 2010; Stallings, 2020). Software literature improves on it in three directions:

- **Comb and windowed methods** process several multiplier bits per step and reduce once at the end (Hankerson et al., 2000; Hankerson et al., 2004).
- **Montgomery multiplication** in $GF(2^k)$ replaces reduction by $m(x)$ with division by $x^k$ (Koç & Acar, 1998).
- **Hardware carry-less multiply** (Intel's PCLMULQDQ instruction) computes 64 × 64-bit polynomial products directly; Gueron and Kounavis (2010) pair it with a fast reduction for the $GF(2^{128})$ arithmetic of GCM.

**Hardware.** Mastrovito (1989) introduced parallel bit-level multipliers, later generalized to arbitrary irreducible polynomials (Halbutogullari & Koç, 2000). Later designs split operands into halves with the Karatsuba technique to save area. For example, Xie et al. (2017) built a digit-serial systolic Karatsuba multiplier on FPGA for the NIST polynomials. Kumari et al. (2025) give a recent preprint example of FPGA modular multipliers over $GF(2^m)$.

**Quantum circuits.** Binary-field multiplication is also an active topic in quantum computing. Running Shor's algorithm against binary elliptic curves needs $GF(2^m)$ multiplication and division as reversible circuits. Yosri et al. (2025) present an ancilla-free multiplication circuit whose gate count grows as $O(m^{\log_2 3})$, improving on the previous $O(m^2)$ bound.

**Synthesis.** Every optimized method computes the same product as Shift-and-XOR; they differ in how they group the shifts, XORs, and reductions. A teaching tool can therefore present Shift-and-XOR as the conceptual algorithm while noting that production code, hardware, and even quantum circuits batch or restructure the same operations.

### 4.4 Inversion and division

Division is multiplication by an inverse. Two families of inversion algorithms dominate:

- **Extended Euclidean Algorithm (EEA).** The EEA, and its binary refinements such as the *almost inverse* algorithm (Schroeppel et al., 1995), maintains Bézout coefficients while computing $\gcd(m(x), b(x)) = 1$ (Menezes et al., 1996; Stallings, 2020).
- **Itoh–Tsujii (Fermat-based).** These algorithms compute $b^{2^m - 2} = b^{-1}$ with $O(\log m)$ multiplications plus cheap squarings (Itoh & Tsujii, 1988), and were adapted from normal to polynomial bases by Guajardo and Paar (2002). They are attractive in hardware, where a fast multiplier already exists.

Hankerson et al. (2000) benchmark inversion variants alongside the rest of binary-field arithmetic in software for the NIST fields. The platform chooses the EEA because it is the method the course textbook teaches (Table 4.7) and the easiest to trace row by row; it then verifies each inverse by multiplying back.

### 4.5 Irreducibility testing and factorization

Choosing or checking a modulus requires an irreducibility test:

- **Factorization.** Berlekamp (1967) gave the first efficient factorization algorithm over finite fields, based on linear algebra. Cantor and Zassenhaus (1981) introduced the probabilistic equal-degree splitting now standard in computer algebra.
- **Irreducibility tests.** Rabin (1980) proposed a test based on $\gcd\big(f(x), x^{2^{m/r}} - x\big)$ for the prime divisors $r$ of $m$. Ben-Or (1981) proposed an incremental test that checks $\gcd\big(f(x), x^{2^i} - x\big) = 1$ for $i = 1, \dots, \lfloor m/2 \rfloor$ and stops at the first nontrivial factor. Gao and Panario (1997) revisited Rabin's test, improving its cost estimate by a $\log n$ factor, and analyzed the probability that a random polynomial has no irreducible factor of small degree. Because most reducible polynomials do have a small factor, an incremental test usually stops after only a few gcds.

The platform's Modulus explorer implements the Ben-Or style gcd checkpoints and falls back to a Berlekamp-style split when all factors share a degree. It displays each checkpoint, which turns a black-box yes/no answer into an explanation.

---

## 5. Cryptographic Applications of Binary Fields (RQ2)

### 5.1 AES

AES (Rijndael) performs byte arithmetic in $GF(2^8)$ modulo $x^8 + x^4 + x^3 + x + 1$ (0x11B):
- the **S-box** is multiplicative inversion followed by an affine map over $GF(2)$;
- **MixColumns** multiplies by the constants {02} and {03} (Daemen & Rijmen, 2002, 2020; NIST, 2001, 2023a).

Daemen and Rijmen (2002) justify inversion as the core of the S-box by its strong nonlinearity, and the affine step by the need to remove simple algebraic structure. The platform's AES S-box walkthrough reproduces FIPS 197 §5.1.1 step by step.

### 5.2 Block-cipher modes over $GF(2^{128})$

**XTS-AES** (disk encryption) uses a tweak that is multiplied by $x$ in $GF(2^{128})$ modulo $x^{128} + x^7 + x^2 + x + 1$ for each successive block. That is a single Shift-and-XOR step with the reduction constant 0x87.
- XTS derives from Rogaway's (2004) XEX construction for tweakable block ciphers.
- It is standardized in IEEE Std 1619-2007 and its 2018 revision (Institute of Electrical and Electronics Engineers [IEEE], 2008, 2019), and approved by NIST in SP 800-38E (Dworkin, 2010).

**GCM** authenticates data with GHASH, a polynomial evaluation in $GF(2^{128})$ under a hash key $H$ (McGrew & Viega, 2004; Dworkin, 2007). The security proof of GCM rests on the algebra of this field. Its practical speed relies on fast $GF(2^{128})$ multiplication, which motivated the carry-less multiply instruction (Gueron & Kounavis, 2010).

### 5.3 Elliptic-curve cryptography over binary fields

Miller (1986) and Koblitz (1987) independently proposed elliptic-curve cryptography. Binary curves $y^2 + xy = x^3 + ax^2 + b$ over $GF(2^m)$ became a major branch because point addition and doubling reduce to field addition, multiplication, and inversion (Cohen & Frey, 2005; Hankerson et al., 2004).

- López and Dahab (1999a) introduced projective coordinates that avoid most inversions.
- They also introduced a Montgomery-ladder scalar multiplication for binary curves that needs no precomputation (López & Dahab, 1999b).
- FIPS 186-4 standardized ten binary curves, the Koblitz curves K-163 to K-571 and the pseudorandom curves B-163 to B-571 (NIST, 2013), using the same five field degrees this project supports, plus 163. SEC 2 lists them as well (Certicom Research, 2010).

**Current status.** The standards landscape changed in 2023. FIPS 186-5 moved the curve definitions into SP 800-186 (NIST, 2023b). SP 800-186 states that "although the specifications for elliptic curves over binary fields are included, these curves are now deprecated," and lists only the 233- to 571-bit binary curves, all marked deprecated (Chen et al., 2023). The cited motivation is simpler standards and interoperability, not a practical break.

On security, the literature distinguishes extension degrees:
- Gaudry et al. (2002) showed that Weil descent can turn some curves over characteristic-2 fields of *composite* degree into hyperelliptic curves where discrete logarithms may be easier. They proposed a check to rule such curves out.
- The standardized fields use prime degrees, which avoid that setting.
- Galbraith and Gaudry (2016) survey later index-calculus algorithms based on summation polynomials and critically review the claims made about their complexity.

**Synthesis.** Binary elliptic curves are now a legacy option for new deployments, while binary fields themselves remain essential through AES, XTS, GCM, coding theory, and code-based post-quantum cryptography (Section 5.6). For the platform, $GF(2^{163})$ through $GF(2^{571})$ remain the right *teaching* fields: they are the course's required sizes, and they show why sparse moduli and word-level algorithms matter at cryptographic scale. The platform should, however, present binary ECC as historically important and deprecated, not as current best practice.

### 5.4 Constrained hardware

Carry-free arithmetic makes binary fields attractive for small chips. Low-area ECC processors have been built for wireless sensor networks (Batina et al., 2006), for RFID security (Lee et al., 2008), and for RFID tag chips (Liu et al., 2014). FPGA designs over $GF(2^{163})$ based on López–Dahab coordinates target low-area applications (Imran et al., 2018). These works show that the bit-level shift and XOR operations a student traces in software correspond directly to the gates of real cryptographic hardware.

### 5.5 Error-correcting codes

Reed–Solomon codes (Reed & Solomon, 1960) perform polynomial arithmetic over $GF(2^m)$, typically $GF(2^8)$. The same operations taught for AES therefore also underpin error correction in storage and communication.

### 5.6 Post-quantum cryptography: binary polynomials return

Quantum computers would break RSA and elliptic-curve cryptography, binary or prime. NIST's post-quantum process therefore matters for how binary arithmetic is motivated today:

- **HQC was selected in 2025.** In March 2025, NIST selected **HQC** (Hamming Quasi-Cyclic), a code-based key-encapsulation mechanism, for standardization as a backup to the lattice-based ML-KEM (Alagic et al., 2025).
- **HQC uses binary polynomial arithmetic.** It works with polynomials over $GF(2)$ modulo $x^n - 1$, the quasi-cyclic structure of Aguilar-Melchor et al. (2018). Its error-correcting layer concatenates a Reed–Muller code with a Reed–Solomon code over $GF(2^8)$ (Aguilar-Melchor et al., 2024).
- **Classic McEliece uses binary Goppa codes.** It descends from McEliece's (1978) original code-based cryptosystem and is built on binary Goppa codes defined over $GF(2^m)$. It was evaluated in the same round but not selected by NIST (Alagic et al., 2025).

**Synthesis.** Two of the operations taught on the platform, XOR addition and multiplication of binary polynomials with reduction, are the working arithmetic of a 2025 NIST selection. The $GF(2^8)$ arithmetic taught for AES reappears inside its Reed–Solomon decoder. This gives the platform a current, forward-looking motivation that does not depend on the deprecated binary curves.

---

## 6. Implementation Security (RQ3)

Timing differences that depend on secret data can leak keys (Kocher, 1996). Field arithmetic is a classic source of such leaks:
- table-based GHASH and AES implementations leak through cache timing;
- Käsper and Schwabe (2009) answer this with bitsliced, constant-time AES-GCM.

Algorithms optimized for teaching tend to be the opposite of constant-time. They stop early, skip work for zero bits, and branch on overflow, all of which make their behavior easier to trace and their running time data-dependent.

**Synthesis.** An educational platform should state plainly that its code is not suitable for protecting secrets. It can also use this contrast as a teaching point: production implementations deliberately make every step take the same time. The Finite Field Lab's guide states this limitation explicitly.

---

## 7. Platforms and Learning Research (RQ4)

### 7.1 Computation tools and libraries

- **MATLAB.** Its Galois-field arrays support $GF(2^m)$ only for $m$ from 1 to 16 ("an integer from 1 through 16"), and its `gf` function computes results rather than explaining them (MathWorks, 2026).
- **Computer algebra systems.** SageMath (The Sage Developers, 2026) supports arbitrary binary fields, but as a general programming environment rather than a guided explanation.
- **Python libraries.** The `galois` library extends NumPy arrays to finite fields and "supports all Galois fields GF(p^m), even arbitrarily large fields." It is a programming library with no step-by-step display (Hostetter, 2026).

### 7.2 Web calculators

- **MiniWebtool's Ring and Field Calculator** handles $GF(p^k)$ with $p \le 31$ and $k \le 6$, so at most $GF(2^6)$. It offers arithmetic, inverses, element orders, and irreducibility checks up to degree 6, and says it shows step-by-step working (MiniWebtool, 2026).
- **The University of New Brunswick's GF(2^m) calculator** offers add, subtract, multiply, and divide for moduli up to degree 8. Input is decimal coefficients, and it returns final results only (Tervo, 2013).

### 7.3 Cryptography visualizers

- **AESvisual** (Ma et al., 2016) visualizes AES encryption and decryption, with a demo mode and a practice mode. It lets users open the $GF(2^8)$ multiplication and addition behind MixColumns.
  - Its classroom evaluation was positive overall.
  - Negative comments said the tool "did not explain the multiplication and addition over $GF(2^8)$."
  - The authors concluded that "the $GF(2^8)$ arithmetic presentation requires improvement."
- **ECvisual**, by the same group (Tao et al., 2012), visualizes elliptic-curve ciphers for teaching.
- **CrypTool-Online's** AES step-by-step page lets learners click each byte to see which bytes it depends on, and change the number of rounds and the S-box (CrypTool Project, 2026). No step-by-step display of the field arithmetic itself is documented there.

These are the closest relatives of this project. They show that cryptography visualization is valued in classrooms, and also that the *field arithmetic underneath* remains the part students find least explained.

### 7.4 Algorithm visualization research

A meta-study of algorithm-visualization experiments concluded that *how* learners use a visualization matters more for learning than *what* it shows them (Hundhausen et al., 2002). Naps et al. (2002) argue that visualization "is of little educational value unless it engages learners in an active learning activity." They propose an engagement taxonomy, ranging from no viewing and viewing up to responding, changing, constructing, and presenting.

### 7.5 Worked examples and step-by-step traces

For novices, studying worked examples is more efficient than unguided problem solving, because it reduces extraneous cognitive load (Sweller & Cooper, 1985). Atkinson et al. (2000) distill design principles from this research, including:
- structuring examples into clearly marked subgoals;
- integrating text with diagrams;
- fading support as expertise grows.

Step traces that label each subgoal (shift, reduce, add) apply these principles directly.

### 7.6 Retrieval practice

Taking a test improves long-term retention more than restudying the same material (Roediger & Karpicke, 2006). This supports embedding short self-checks in lessons and offering low-stakes timed practice.

### 7.7 Gamification

Deterding et al. (2011) define gamification as the use of game design elements in non-game contexts. Hamari et al. (2014) review empirical studies and find mostly positive effects, but effects that depend heavily on the context and the users. A later meta-analysis found significant small effects of gamification on cognitive (g = .49), motivational (g = .36), and behavioral (g = .25) learning outcomes. Only the cognitive effect stayed stable in methodologically rigorous studies (Sailer & Homner, 2020). Game elements therefore work best when they serve the learning goal, rather than being decoration.

### 7.8 Educational chatbots and AI tutors

**Evidence of benefit.** Systematic reviews of 53 and 36 studies report that educational chatbots provide immediate, always-available help and support self-paced learning (Okonkwo & Ade-Ibijola, 2021; Kuhail et al., 2023). A meta-analysis of 24 randomized studies found that AI chatbots had a positive effect on students' learning outcomes (Wu & Yu, 2024).

**Risks.** The same reviews raise concerns about accuracy, limited understanding of student questions, and over-reliance.

**Design responses.** Two approaches address these risks:
- *Course-specific, guard-railed design.* Harvard's CS50 deployed course-specific AI tools, designed "to guide students toward solutions rather than offer them outright," to thousands of students in 2023, and students reported feeling they had "a personal tutor" (Liu et al., 2024).
- *Grounding in curated content.* Retrieval-augmented generation grounds a language model's answers in a curated document collection to improve factual accuracy (Lewis et al., 2020).

A guide that answers from a vetted, course-specific knowledge base, and only falls back to a grounded model, follows both lines of evidence.

---

## 8. Comparison with Similar Platforms

The table compares the Finite Field Lab with the platforms reviewed in Section 7. Entries come from each platform's own documentation or page, checked in November 2026; "not stated" means the source does not say.

| Platform | Largest binary field | Shows each step | Cryptographic sizes (163 to 571 bits) | Lessons and self-checks | Game | Built-in guide | Crypto applications |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| MATLAB `gf` (MathWorks, 2026) | $GF(2^{16})$ | No | No | No | No | No | No |
| SageMath (The Sage Developers, 2026) | Arbitrary | No (programming environment) | Yes, by programming | No | No | No | By programming |
| `galois` library (Hostetter, 2026) | Arbitrary | Not stated | Yes, by programming | No | No | No | Reed–Solomon and BCH codes |
| MiniWebtool (2026) | $GF(2^6)$ | Yes (stated) | No | No | No | No | No |
| UNB GF(2^m) calculator (Tervo, 2013) | $GF(2^8)$ | No (final results) | No | Course notes | No | No | No |
| AESvisual (Ma et al., 2016) | $GF(2^8)$ only | Yes, for AES | No | Practice mode | No | No | AES only |
| ECvisual (Tao et al., 2012) | Not stated | Yes, for ECC | Not stated | Not stated | No | No | ECC only |
| CrypTool-Online AES (CrypTool Project, 2026) | $GF(2^8)$ (inside AES) | Byte dependencies, not field arithmetic | No | Not stated | No | No | AES only |
| **Finite Field Lab (this project)** | **$GF(2^{571})$, 13 fields; operands up to 4,194,304 bits** | **Yes: Shift-and-XOR, reduction, Table 4.7 EEA, irreducibility checkpoints** | **Yes, all six required fields** | **7 lessons, self-checks, timed quiz** | **Field Quest** | **Lab Guide (knowledge base plus optional grounded AI)** | **XTS-AES, GCM/GHASH, binary ECC, AES S-box** |

**What makes the Finite Field Lab distinctive.** Among the platforms reviewed here, it is the only one that combines all of the following:

1. **Explanation at cryptographic scale.** Step-by-step traces at the field sizes real standards use, where the others either stop at $GF(2^6)$ to $GF(2^{16})$ or compute without explaining.
2. **It fills the gap students reported.** It explains the binary-field arithmetic itself, which AESvisual's students said was missing (Ma et al., 2016), and links it to four real applications rather than one.
3. **An evidence-based learning path.** It wraps the calculator in the techniques the learning research supports: engagement (Section 7.4), worked examples (7.5), retrieval practice (7.6), learning-centred game design (7.7), and a grounded course-specific guide (7.8).
4. **It checks its own answers.** It verifies every inverse and quotient by multiplying back, and it is backed by an independent audit of 10,000 cases.

**Honest limits of the comparison.** The comparison is limited to the tools found in this review. Commercial or unpublished tools may exist. Unlike AESvisual, the Finite Field Lab has not yet been evaluated with students (Gap G5).

---

## 9. Evidence Matrix

| Theme | Key sources | Main finding | Implication for the platform |
| :--- | :--- | :--- | :--- |
| Field foundations | Lidl & Niederreiter (1994, 1996); Mullen & Panario (2013); Shoup (2008); Stallings (2020); Paar et al. (2024) | $GF(2^m) = GF(2)[x]/\langle m(x)\rangle$ requires an irreducible $m(x)$ | Teach the definition first; show binary, hex, and polynomial forms together |
| Reduction | Schroeppel et al. (1995); Hankerson et al. (2000); NIST (2013); Certicom Research (2010) | Sparse trinomials and pentanomials allow word-level reduction | Use the standard moduli; trace schoolbook steps; reduce huge inputs in linear time |
| Multiplication | Mastrovito (1989); Koç & Acar (1998); Halbutogullari & Koç (2000); Gueron & Kounavis (2010); Xie et al. (2017); Kumari et al. (2025); Yosri et al. (2025) | Optimized software, hardware, and quantum methods restructure the Shift-and-XOR operations | Present Shift-and-XOR as the conceptual algorithm |
| Inversion | Itoh & Tsujii (1988); Menezes et al. (1996); Guajardo & Paar (2002) | EEA is transparent and textbook-aligned; Itoh–Tsujii suits hardware | Use EEA (Table 4.7) as both algorithm and explanation; verify by multiplying back |
| Irreducibility | Berlekamp (1967); Rabin (1980); Ben-Or (1981); Cantor & Zassenhaus (1981); Gao & Panario (1997) | gcd-based tests with factor splitting are efficient | Show each gcd checkpoint and a factor witness when a polynomial is reducible |
| Symmetric applications | Daemen & Rijmen (2002); NIST (2001, 2023a); Rogaway (2004); IEEE (2008, 2019); McGrew & Viega (2004); Dworkin (2007, 2010) | AES, XTS, and GCM depend on $GF(2^8)$ and $GF(2^{128})$ | Applications tab: S-box, XTS tweak chain, GHASH |
| Binary ECC | Miller (1986); Koblitz (1987); López & Dahab (1999a, 1999b); Chen et al. (2023); Gaudry et al. (2002); Galbraith & Gaudry (2016) | Historically important; deprecated by NIST in 2023 | Teach it as legacy context; keep the large fields for their algorithmic lessons |
| Post-quantum | Alagic et al. (2025); Aguilar-Melchor et al. (2018, 2024); McEliece (1978) | HQC (selected 2025) uses binary polynomial arithmetic and Reed–Solomon over $GF(2^8)$ | A current motivation for binary arithmetic that does not depend on binary ECC |
| Hardware | Batina et al. (2006); Lee et al. (2008); Liu et al. (2014); Imran et al. (2018) | Carry-free arithmetic gives small, low-power circuits | Explain why bit-level traces mirror real circuits |
| Side channels | Kocher (1996); Käsper & Schwabe (2009) | Data-dependent timing leaks secrets | State the educational, non-constant-time limitation explicitly |
| Comparable platforms | MathWorks (2026); The Sage Developers (2026); Hostetter (2026); MiniWebtool (2026); Tervo (2013); Ma et al. (2016); Tao et al. (2012); CrypTool Project (2026) | Small fields, results only, or a single application; students asked for GF(2^8) arithmetic to be explained | Large-field step traces plus four applications |
| Learning design | Hundhausen et al. (2002); Naps et al. (2002); Sweller & Cooper (1985); Atkinson et al. (2000); Roediger & Karpicke (2006) | Engagement, worked examples, and retrieval practice improve learning | Interactive traces, lessons with self-checks, timed quiz |
| Motivation and help | Deterding et al. (2011); Hamari et al. (2014); Sailer & Homner (2020); Okonkwo & Ade-Ibijola (2021); Kuhail et al. (2023); Wu & Yu (2024); Liu et al. (2024); Lewis et al. (2020) | Game elements and AI tutors help when tied to learning goals, guard-railed, and grounded | Field Quest game; Lab Guide built on a curated knowledge base, with optional grounded AI |

---

## 10. Research Gaps and How the Project Responds

**G1. No platform combines cryptographic field sizes with step-level explanation.**
- *Evidence:* MATLAB stops at $m = 16$. MiniWebtool stops at $m = 6$, and the UNB calculator at $m = 8$. SageMath and `galois` compute large fields but do not explain them. AESvisual covers only $GF(2^8)$, and its students said the field arithmetic was not explained (Sections 7.1 to 7.3).
- *Response:* The Finite Field Lab supports 13 fields up to $GF(2^{571})$ and operands of any practical size, with Shift-and-XOR, reduction, and Table 4.7 traces at every size.

**G2. Passive visualizations teach poorly.**
- *Evidence:* Watching an animation is less effective than responding to it or constructing a solution (Hundhausen et al., 2002; Naps et al., 2002).
- *Response:* Learners act on the material:
  - they toggle bits and step through traces;
  - they answer lesson self-checks;
  - they solve Bit Vault puzzles, where each move is a field operation whose math is explained;
  - they race the Lightning Round quiz, which applies retrieval practice (Roediger & Karpicke, 2006) and game design focused on learning (Sailer & Homner, 2020).

**G3. The motivation for large binary fields has shifted.**
- *Evidence:* With binary curves deprecated (Chen et al., 2023), "because ECC uses them" is no longer a sufficient rationale on its own. Meanwhile, binary polynomial arithmetic gained a new role in HQC (Alagic et al., 2025).
- *Response:* The platform motivates binary fields mainly through AES, XTS-AES, GCM, coding theory, and post-quantum codes. It presents binary ECC as legacy context, and keeps the 163- to 571-bit fields for what they teach about sparse moduli, word-level reduction, and scale.

**G4. Transparency conflicts with constant-time execution.**
- *Evidence:* Code that is easy to trace leaks timing information; code that resists timing attacks hides its steps (Käsper & Schwabe, 2009; Kocher, 1996).
- *Response:* The platform prioritizes transparency, states that it is not for protecting secrets, and turns the contrast into teaching content.

**G5. Learning outcomes have not been measured.**
- *Evidence:* The design draws on established learning research, but the platform has not yet been evaluated with students. AESvisual, by contrast, reported a classroom survey (Ma et al., 2016).
- *Response (future work):* A pre-test/post-test study comparing the platform with textbook-only study, together with usage logging of traces, quizzes, and guide questions. This is the most important next step.

---

## 11. Conclusion

The algorithms for $GF(2^m)$ arithmetic are mature and well documented, from Berlekamp's factorization and the Extended Euclidean Algorithm to word-level reduction and carry-less multiplication, and they are still being optimized for FPGAs and quantum circuits. Binary fields remain indispensable in symmetric cryptography and have gained a role in post-quantum cryptography, even as binary elliptic curves move to legacy status.

What the literature and the existing platforms lack is a learning environment that operates at cryptographic scale *and* exposes every step, informed by evidence on engagement, worked examples, retrieval practice, gamification, and grounded AI guidance. The Finite Field Lab is designed for that gap, and its next milestone should be an empirical evaluation of how well it teaches.

---

## References

Aguilar-Melchor, C., Aragon, N., Deneuville, J.-C., Gaborit, P., Lacan, J., & Zémor, G. (2024). Efficient error-correcting codes for the HQC post-quantum cryptosystem. *Designs, Codes and Cryptography, 92*(12), 4511–4530. https://doi.org/10.1007/s10623-024-01507-6

Aguilar-Melchor, C., Blazy, O., Deneuville, J.-C., Gaborit, P., & Zémor, G. (2018). Efficient encryption from random quasi-cyclic codes. *IEEE Transactions on Information Theory, 64*(5), 3927–3943. https://doi.org/10.1109/TIT.2018.2804444

Alagic, G., Bros, M., Ciadoux, P., Cooper, D., Dang, Q., Dang, T., Kelsey, J., Lichtinger, J., Liu, Y.-K., Miller, C., Moody, D., Peralta, R., Perlner, R., Robinson, A., Silberg, H., Smith-Tone, D., & Waller, N. (2025). *Status report on the fourth round of the NIST post-quantum cryptography standardization process* (NIST Interagency Report 8545). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.IR.8545

Atkinson, R. K., Derry, S. J., Renkl, A., & Wortham, D. (2000). Learning from examples: Instructional principles from the worked examples research. *Review of Educational Research, 70*(2), 181–214. https://doi.org/10.2307/1170661

Batina, L., Mentens, N., Sakiyama, K., Preneel, B., & Verbauwhede, I. (2006). Low-cost elliptic curve cryptography for wireless sensor networks. In *Security and Privacy in Ad-Hoc and Sensor Networks (ESAS 2006)* (Lecture Notes in Computer Science, Vol. 4357, pp. 6–17). Springer. https://doi.org/10.1007/11964254_3

Ben-Or, M. (1981). Probabilistic algorithms in finite fields. In *22nd Annual Symposium on Foundations of Computer Science* (pp. 394–398). IEEE. https://doi.org/10.1109/SFCS.1981.37

Berlekamp, E. R. (1967). Factoring polynomials over finite fields. *Bell System Technical Journal, 46*(8), 1853–1859. https://doi.org/10.1002/j.1538-7305.1967.tb03174.x

Cantor, D. G., & Zassenhaus, H. (1981). A new algorithm for factoring polynomials over finite fields. *Mathematics of Computation, 36*(154), 587–592. https://doi.org/10.1090/S0025-5718-1981-0606517-5

Certicom Research. (2010). *SEC 2: Recommended elliptic curve domain parameters* (Version 2.0). Standards for Efficient Cryptography Group. https://www.secg.org/sec2-v2.pdf

Chen, L., Moody, D., Regenscheid, A., Robinson, A., & Randall, K. (2023). *Recommendations for discrete logarithm-based cryptography: Elliptic curve domain parameters* (NIST Special Publication 800-186). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-186

Cohen, H., & Frey, G. (Eds.). (2005). *Handbook of elliptic and hyperelliptic curve cryptography*. Chapman & Hall/CRC. https://doi.org/10.1201/9781420034981

CrypTool Project. (2026). *AES (step-by-step)* [Web application]. CrypTool-Online. Retrieved November 29, 2026, from https://www.cryptool.org/en/cto/aes-step-by-step

Daemen, J., & Rijmen, V. (2002). *The design of Rijndael: AES, the Advanced Encryption Standard*. Springer. https://doi.org/10.1007/978-3-662-04722-4

Daemen, J., & Rijmen, V. (2020). *The design of Rijndael: The Advanced Encryption Standard (AES)* (2nd ed.). Springer. https://doi.org/10.1007/978-3-662-60769-5

Deterding, S., Dixon, D., Khaled, R., & Nacke, L. (2011). From game design elements to gamefulness: Defining "gamification." In *Proceedings of the 15th International Academic MindTrek Conference* (pp. 9–15). ACM. https://doi.org/10.1145/2181037.2181040

Dworkin, M. (2007). *Recommendation for block cipher modes of operation: Galois/Counter Mode (GCM) and GMAC* (NIST Special Publication 800-38D). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-38D

Dworkin, M. (2010). *Recommendation for block cipher modes of operation: The XTS-AES mode for confidentiality on storage devices* (NIST Special Publication 800-38E). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-38E

Galbraith, S. D., & Gaudry, P. (2016). Recent progress on the elliptic curve discrete logarithm problem. *Designs, Codes and Cryptography, 78*(1), 51–72. https://doi.org/10.1007/s10623-015-0146-7

Gao, S., & Panario, D. (1997). Tests and constructions of irreducible polynomials over finite fields. In F. Cucker & M. Shub (Eds.), *Foundations of Computational Mathematics* (pp. 346–361). Springer. https://doi.org/10.1007/978-3-642-60539-0_27

von zur Gathen, J., & Gerhard, J. (2013). *Modern computer algebra* (3rd ed.). Cambridge University Press. https://doi.org/10.1017/CBO9781139856065

Gaudry, P., Hess, F., & Smart, N. P. (2002). Constructive and destructive facets of Weil descent on elliptic curves. *Journal of Cryptology, 15*(1), 19–46. https://doi.org/10.1007/s00145-001-0011-x

Guajardo, J., & Paar, C. (2002). Itoh–Tsujii inversion in standard basis and its application in cryptography and codes. *Designs, Codes and Cryptography, 25*(2), 207–216. https://doi.org/10.1023/A:1013860532636

Gueron, S., & Kounavis, M. E. (2010). Efficient implementation of the Galois Counter Mode using a carry-less multiplier and a fast reduction algorithm. *Information Processing Letters, 110*(14–15), 549–553. https://doi.org/10.1016/j.ipl.2010.04.011

Halbutogullari, A., & Koç, Ç. K. (2000). Mastrovito multiplier for general irreducible polynomials. *IEEE Transactions on Computers, 49*(5), 503–518. https://doi.org/10.1109/12.859542

Hamari, J., Koivisto, J., & Sarsa, H. (2014). Does gamification work? A literature review of empirical studies on gamification. In *2014 47th Hawaii International Conference on System Sciences* (pp. 3025–3034). IEEE. https://doi.org/10.1109/HICSS.2014.377

Hankerson, D., López Hernandez, J., & Menezes, A. (2000). Software implementation of elliptic curve cryptography over binary fields. In *Cryptographic Hardware and Embedded Systems (CHES 2000)* (Lecture Notes in Computer Science, Vol. 1965, pp. 1–24). Springer. https://doi.org/10.1007/3-540-44499-8_1

Hankerson, D., Menezes, A., & Vanstone, S. (2004). *Guide to elliptic curve cryptography*. Springer. https://doi.org/10.1007/b97644

Hostetter, M. (2026). *galois: A performant NumPy extension for Galois fields and their applications* (Version 0.4.11) [Computer software]. https://github.com/mhostetter/galois

Hundhausen, C. D., Douglas, S. A., & Stasko, J. T. (2002). A meta-study of algorithm visualization effectiveness. *Journal of Visual Languages & Computing, 13*(3), 259–290. https://doi.org/10.1006/jvlc.2002.0237

Imran, M., Rashid, M., & Shafi, I. (2018). Lopez Dahab based elliptic crypto processor (ECP) over GF(2^163) for low-area applications on FPGA. In *2018 International Conference on Engineering and Emerging Technologies (ICEET)* (pp. 1–6). IEEE. https://doi.org/10.1109/ICEET1.2018.8338645

Institute of Electrical and Electronics Engineers. (2008). *IEEE standard for cryptographic protection of data on block-oriented storage devices* (IEEE Std 1619-2007). https://doi.org/10.1109/IEEESTD.2008.4493450

Institute of Electrical and Electronics Engineers. (2019). *IEEE standard for cryptographic protection of data on block-oriented storage devices* (IEEE Std 1619-2018). https://doi.org/10.1109/IEEESTD.2019.8637988

Itoh, T., & Tsujii, S. (1988). A fast algorithm for computing multiplicative inverses in GF(2^m) using normal bases. *Information and Computation, 78*(3), 171–177. https://doi.org/10.1016/0890-5401(88)90024-7

Käsper, E., & Schwabe, P. (2009). Faster and timing-attack resistant AES-GCM. In *Cryptographic Hardware and Embedded Systems (CHES 2009)* (Lecture Notes in Computer Science, Vol. 5747, pp. 1–17). Springer. https://doi.org/10.1007/978-3-642-04138-9_1

Koblitz, N. (1987). Elliptic curve cryptosystems. *Mathematics of Computation, 48*(177), 203–209. https://doi.org/10.1090/S0025-5718-1987-0866109-5

Koç, Ç. K., & Acar, T. (1998). Montgomery multiplication in GF(2^k). *Designs, Codes and Cryptography, 14*(1), 57–69. https://doi.org/10.1023/A:1008208521515

Kocher, P. C. (1996). Timing attacks on implementations of Diffie-Hellman, RSA, DSS, and other systems. In *Advances in Cryptology (CRYPTO '96)* (Lecture Notes in Computer Science, Vol. 1109, pp. 104–113). Springer. https://doi.org/10.1007/3-540-68697-5_9

Kuhail, M. A., Alturki, N., Alramlawi, S., & Alhejori, K. (2023). Interacting with educational chatbots: A systematic review. *Education and Information Technologies, 28*(1), 973–1018. https://doi.org/10.1007/s10639-022-11177-3

Kumari, R., Purohit, G., & Karmakar, A. (2025). *Efficient hardware implementation of modular multiplier over GF(2^m) on FPGA* (arXiv:2506.09464) [Preprint]. arXiv. https://arxiv.org/abs/2506.09464

Lee, Y. K., Sakiyama, K., Batina, L., & Verbauwhede, I. (2008). Elliptic-curve-based security processor for RFID. *IEEE Transactions on Computers, 57*(11), 1514–1527. https://doi.org/10.1109/TC.2008.148

Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W., Rocktäschel, T., Riedel, S., & Kiela, D. (2020). *Retrieval-augmented generation for knowledge-intensive NLP tasks* (arXiv:2005.11401) [Preprint]. arXiv. https://arxiv.org/abs/2005.11401

Lidl, R., & Niederreiter, H. (1994). *Introduction to finite fields and their applications* (Rev. ed.). Cambridge University Press. https://doi.org/10.1017/CBO9781139172769

Lidl, R., & Niederreiter, H. (1996). *Finite fields* (2nd ed., Encyclopedia of Mathematics and Its Applications, Vol. 20). Cambridge University Press. https://doi.org/10.1017/CBO9780511525926

Liu, R., Zenke, C., Liu, C., Holmes, A., Thornton, P., & Malan, D. J. (2024). Teaching CS50 with AI: Leveraging generative artificial intelligence in computer science education. In *Proceedings of the 55th ACM Technical Symposium on Computer Science Education (SIGCSE 2024)* (pp. 750–756). ACM. https://doi.org/10.1145/3626252.3630938

Liu, Z., Liu, D., Zou, X., Lin, H., & Cheng, J. (2014). Design of an elliptic curve cryptography processor for RFID tag chips. *Sensors, 14*(10), 17883–17904. https://doi.org/10.3390/s141017883

López, J., & Dahab, R. (1999a). Improved algorithms for elliptic curve arithmetic in GF(2^n). In *Selected Areas in Cryptography (SAC '98)* (Lecture Notes in Computer Science, Vol. 1556, pp. 201–212). Springer. https://doi.org/10.1007/3-540-48892-8_16

López, J., & Dahab, R. (1999b). Fast multiplication on elliptic curves over GF(2^m) without precomputation. In *Cryptographic Hardware and Embedded Systems (CHES '99)* (Lecture Notes in Computer Science, Vol. 1717, pp. 316–327). Springer. https://doi.org/10.1007/3-540-48059-5_27

Ma, J., Tao, J., Mayo, J., Shene, C.-K., Keranen, M., & Wang, C. (2016). AESvisual: A visualization tool for the AES cipher. In *Proceedings of the 2016 ACM Conference on Innovation and Technology in Computer Science Education (ITiCSE '16)* (pp. 230–235). ACM. https://doi.org/10.1145/2899415.2899425

Mastrovito, E. D. (1989). VLSI designs for multiplication over finite fields GF(2^m). In *Applied Algebra, Algebraic Algorithms and Error-Correcting Codes (AAECC-6)* (Lecture Notes in Computer Science, Vol. 357, pp. 297–309). Springer. https://doi.org/10.1007/3-540-51083-4_67

MathWorks. (2026). *gf: Create Galois field array* [Software documentation, Communications Toolbox]. Retrieved November 29, 2026, from https://www.mathworks.com/help/comm/ref/gf.html

McEliece, R. J. (1978). *A public-key cryptosystem based on algebraic coding theory* (DSN Progress Report 42-44, pp. 114–116). Jet Propulsion Laboratory. https://ipnpr.jpl.nasa.gov/progress_report/42-44/44N.html

McGrew, D. A., & Viega, J. (2004). The security and performance of the Galois/Counter Mode (GCM) of operation. In *Progress in Cryptology (INDOCRYPT 2004)* (Lecture Notes in Computer Science, Vol. 3348, pp. 343–355). Springer. https://doi.org/10.1007/978-3-540-30556-9_27

Menezes, A. J., van Oorschot, P. C., & Vanstone, S. A. (1996). *Handbook of applied cryptography*. CRC Press. https://doi.org/10.1201/9781439821916

Miller, V. S. (1986). Use of elliptic curves in cryptography. In *Advances in Cryptology (CRYPTO '85)* (Lecture Notes in Computer Science, Vol. 218, pp. 417–426). Springer. https://doi.org/10.1007/3-540-39799-X_31

MiniWebtool. (2026). *Ring and field calculator* [Web application]. Retrieved November 29, 2026, from https://miniwebtool.com/ring-and-field-calculator/

Mullen, G. L., & Panario, D. (2013). *Handbook of finite fields*. Chapman and Hall/CRC. https://doi.org/10.1201/b15006

Naps, T. L., Rößling, G., Almstrum, V., Dann, W., Fleischer, R., Hundhausen, C., Korhonen, A., Malmi, L., McNally, M., Rodger, S., & Velázquez-Iturbide, J. Á. (2002). Exploring the role of visualization and engagement in computer science education. In *Working Group Reports from ITiCSE on Innovation and Technology in Computer Science Education* (pp. 131–152). ACM. https://doi.org/10.1145/960568.782998

National Institute of Standards and Technology. (2001). *Advanced Encryption Standard (AES)* (Federal Information Processing Standards Publication 197). https://doi.org/10.6028/NIST.FIPS.197

National Institute of Standards and Technology. (2013). *Digital Signature Standard (DSS)* (Federal Information Processing Standards Publication 186-4). https://doi.org/10.6028/NIST.FIPS.186-4

National Institute of Standards and Technology. (2023a). *Advanced Encryption Standard (AES)* (Federal Information Processing Standards Publication 197, updated). https://doi.org/10.6028/NIST.FIPS.197-upd1

National Institute of Standards and Technology. (2023b). *Digital Signature Standard (DSS)* (Federal Information Processing Standards Publication 186-5). https://doi.org/10.6028/NIST.FIPS.186-5

Okonkwo, C. W., & Ade-Ibijola, A. (2021). Chatbots applications in education: A systematic review. *Computers and Education: Artificial Intelligence, 2*, Article 100033. https://doi.org/10.1016/j.caeai.2021.100033

Paar, C., & Pelzl, J. (2010). *Understanding cryptography: A textbook for students and practitioners*. Springer. https://doi.org/10.1007/978-3-642-04101-3

Paar, C., Pelzl, J., & Güneysu, T. (2024). *Understanding cryptography: From established symmetric and asymmetric ciphers to post-quantum algorithms* (2nd ed.). Springer. https://doi.org/10.1007/978-3-662-69007-9

Rabin, M. O. (1980). Probabilistic algorithms in finite fields. *SIAM Journal on Computing, 9*(2), 273–280. https://doi.org/10.1137/0209024

Reed, I. S., & Solomon, G. (1960). Polynomial codes over certain finite fields. *Journal of the Society for Industrial and Applied Mathematics, 8*(2), 300–304. https://doi.org/10.1137/0108018

Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science, 17*(3), 249–255. https://doi.org/10.1111/j.1467-9280.2006.01693.x

Rogaway, P. (2004). Efficient instantiations of tweakable blockciphers and refinements to modes OCB and PMAC. In *Advances in Cryptology (ASIACRYPT 2004)* (Lecture Notes in Computer Science, Vol. 3329, pp. 16–31). Springer. https://doi.org/10.1007/978-3-540-30539-2_2

The Sage Developers. (2026). *SageMath, the Sage Mathematics Software System* [Computer software]. Retrieved November 29, 2026, from https://www.sagemath.org/

Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. *Educational Psychology Review, 32*(1), 77–112. https://doi.org/10.1007/s10648-019-09498-w

Schroeppel, R., Orman, H., O'Malley, S., & Spatscheck, O. (1995). Fast key exchange with elliptic curve systems. In *Advances in Cryptology (CRYPTO '95)* (Lecture Notes in Computer Science, Vol. 963, pp. 43–56). Springer. https://doi.org/10.1007/3-540-44750-4_4

Shoup, V. (2008). *A computational introduction to number theory and algebra* (2nd ed.). Cambridge University Press. https://doi.org/10.1017/CBO9780511814549

Stallings, W. (2020). *Cryptography and network security: Principles and practice* (8th ed.). Pearson.

Sweller, J., & Cooper, G. A. (1985). The use of worked examples as a substitute for problem solving in learning algebra. *Cognition and Instruction, 2*(1), 59–89. https://doi.org/10.1207/s1532690xci0201_3

Tao, J., Ma, J., Keranen, M., Mayo, J., & Shene, C.-K. (2012). ECvisual: A visualization tool for elliptic curve based ciphers. In *Proceedings of the 43rd ACM Technical Symposium on Computer Science Education (SIGCSE '12)* (pp. 571–576). ACM. https://doi.org/10.1145/2157136.2157298

Tervo, R. (2013). *GF(2^m) calculator* [Web application]. ECE4253 Digital Communications, University of New Brunswick. Retrieved November 29, 2026, from https://www.ece.unb.ca/cgi-bin/tervo/calc2.pl

Wu, R., & Yu, Z. (2024). Do AI chatbots improve students learning outcomes? Evidence from a meta-analysis. *British Journal of Educational Technology, 55*(1), 10–33. https://doi.org/10.1111/bjet.13334

Xie, J., Meher, P. K., Sun, M., Li, Y., Zeng, B., & Mao, Z.-H. (2017). Efficient FPGA implementation of low-complexity systolic Karatsuba multiplier over GF(2^m) based on NIST polynomials. *IEEE Transactions on Circuits and Systems I: Regular Papers, 64*(7), 1815–1825. https://doi.org/10.1109/TCSI.2017.2677962

Yosri, N., Gavinsky, D., & Maslov, D. (2025). *Asymptotic yet practical optimization of quantum circuits implementing GF(2^m) multiplication and division operations* (arXiv:2511.20618) [Preprint]. arXiv. https://arxiv.org/abs/2511.20618

---

## Appendix A: Annotated Bibliography of Core Sources

**Textbooks and handbooks**
- **Stallings (2020).** The course textbook. Chapter 4 presents $GF(2^m)$ via the polynomial basis, Shift-and-XOR multiplication, and the Table 4.7 Extended Euclid layout that the platform reproduces. Chapters 5, 6, 10, and 12 supply the AES, XTS-AES, ECC, and GCM contexts used in the Applications tab.
- **Paar, Pelzl, and Güneysu (2024).** The 2024 second edition of a widely used cryptography textbook. It keeps the engineering treatment of $GF(2^m)$ and adds a post-quantum chapter, making it the most current textbook source here.
- **Lidl and Niederreiter (1994, 1996); Mullen and Panario (2013).** The standard mathematical references on finite fields. They establish existence and uniqueness (order $p^n$), the polynomial construction, and irreducibility theory, and anchor Lesson 1.1's definition.
- **Hankerson, Menezes, and Vanstone (2004).** The definitive practical guide to ECC arithmetic. Its binary-field chapters cover fast reduction for the NIST polynomials, comb multiplication, and inversion.

**Algorithms**
- **Hankerson, López Hernandez, and Menezes (2000).** An extensive study of software implementations of the NIST binary curves and their field arithmetic. It is the primary source for word-level fast reduction, the idea behind the platform's linear-time reduction of very long inputs.
- **Itoh and Tsujii (1988); Guajardo and Paar (2002).** The Fermat-based inversion family, an important alternative to the Extended Euclidean Algorithm, especially in hardware.
- **Berlekamp (1967); Rabin (1980); Ben-Or (1981); Gao and Panario (1997).** Foundations of irreducibility testing and factorization over finite fields. They are behind the Modulus explorer's gcd checkpoints and Berlekamp split.
- **Xie et al. (2017); Kumari et al. (2025); Yosri et al. (2025).** Hardware (FPGA) and quantum-circuit work on $GF(2^m)$ multiplication, showing that the topic is still actively researched.

**Standards and applications**
- **Daemen and Rijmen (2002); NIST (2001, 2023a).** The design rationale and the standard for AES, including the $GF(2^8)$ S-box (inversion plus affine map) and MixColumns.
- **Rogaway (2004); IEEE (2008, 2019); Dworkin (2010).** The theory (XEX) and the standards behind XTS-AES, whose tweak update is one $GF(2^{128})$ multiplication by $x$.
- **McGrew and Viega (2004); Dworkin (2007); Gueron and Kounavis (2010).** GCM's design, standardization, and fast $GF(2^{128})$ implementation with carry-less multiplication.
- **Chen et al. (2023).** NIST SP 800-186, which deprecates elliptic curves over binary fields. It is essential for presenting binary ECC accurately as legacy technology.
- **Alagic et al. (2025); Aguilar-Melchor et al. (2018, 2024).** NIST's 2025 selection of HQC and the papers defining its binary quasi-cyclic polynomial arithmetic and its Reed–Solomon code over $GF(2^8)$. They provide the post-quantum motivation for binary arithmetic.
- **Kocher (1996); Käsper and Schwabe (2009).** Timing side channels and constant-time AES-GCM. They explain why educational code must not be used to protect secrets.

**Comparable platforms**
- **Ma et al. (2016); Tao et al. (2012).** AESvisual and ECvisual, peer-reviewed cryptography visualizers and the closest academic relatives of this project. AESvisual's evaluation documents that students wanted the $GF(2^8)$ arithmetic explained step by step.
- **MathWorks (2026); The Sage Developers (2026); Hostetter (2026); MiniWebtool (2026); Tervo (2013); CrypTool Project (2026).** The computation tools and web calculators compared in Section 8.

**Learning research**
- **Hundhausen et al. (2002); Naps et al. (2002).** Evidence that learner engagement, not visual polish, determines the effectiveness of algorithm visualization. They justify interactive traces, puzzles, and quizzes.
- **Sweller and Cooper (1985); Atkinson et al. (2000); Roediger and Karpicke (2006).** Worked-example and testing-effect research, behind the step-labelled traces, the lesson self-checks, and the Lightning Round.
- **Deterding et al. (2011); Hamari et al. (2014); Sailer and Homner (2020).** The definition of gamification, a review of its effects, and a meta-analysis on learning outcomes. They guide the design of Field Quest around learning goals.
- **Okonkwo and Ade-Ibijola (2021); Kuhail et al. (2023); Wu and Yu (2024); Liu et al. (2024); Lewis et al. (2020).** Reviews and a meta-analysis of educational chatbots, Harvard's guard-railed CS50 AI tutor, and retrieval grounding. Together they inform the Lab Guide's knowledge-base-first, course-specific design.

---

## Appendix B: Source Verification Audit Trail

Verification followed the ARS deep-research source-verification protocol (Tier 0 Semantic Scholar/OpenAlex, Tier 1 DOI, Tier 2 web check) and was run on all 79 references on November 29, 2026.

| Check | Result |
| :--- | :--- |
| References with a DOI resolved on Crossref (Tier 1) | 67 of 67. Title and first author confirmed for every one. |
| Matched on Semantic Scholar or OpenAlex (Tier 0) | 67 of 67 found. Differences were only capitalization, subtitles, or corporate versus individual authors for NIST standards. |
| arXiv preprints confirmed through the arXiv API | 3 of 3 (Kumari et al., 2025; Lewis et al., 2020; Yosri et al., 2025) |
| Web platforms and documents opened and checked | 8 of 8 (CrypTool-Online, `galois`, MathWorks, MiniWebtool, SageMath, SEC 2, UNB calculator, NIST SP 800-186 PDF) |
| Sources without a DOI or URL, checked by web search | 2 of 2 (McEliece, 1978, via the JPL progress-report index; Stallings, 2020, 8th edition, via the Pearson catalog) |
| Fabricated or unresolvable references | **0** |

**Claim checks.** Each specific claim about a source was compared with the source's own abstract or full text:
- SP 800-186 deprecating binary curves: full text, quoted.
- MATLAB's $m \le 16$ limit: documentation, quoted.
- AESvisual students' comments on $GF(2^8)$ arithmetic: full text, quoted.
- The CS50 AI tools: abstract, quoted.
- Sailer and Homner's effect sizes: abstract.
- The sample sizes in Wu and Yu, Kuhail et al., and Okonkwo and Ade-Ibijola: abstracts.
- Naps et al.'s engagement claim: abstract, quoted.
- Each platform's field limits and features: live pages.

**Corrections made during verification.** The previous version of this document had five problems, all now fixed:
1. Its PlanetCalc link (`planetcalc.com/8595`) opens an unrelated arithmetic-sequence calculator, so the entry was removed.
2. It described MiniWebtool as lacking step-by-step working. The page says it does show working, but only up to $GF(2^6)$; the description is corrected.
3. Two inherited citations were missing authors (now Liu et al., 2014; Imran et al., 2018).
4. Several claims were stated more strongly than the cited sources support. The wording on Hankerson et al. (2000), Gao and Panario (1997), Galbraith and Gaudry (2016), and Hundhausen et al. (2002) now follows those sources more closely.
5. A search-engine summary had misreported Sailer and Homner's (2020) effect sizes; the figures now come from the paper's abstract.

**Remaining limits.** Bibliographic verification confirms that each source exists and is cited correctly, not that every sentence of a long book has been read. Book-level claims rely on standard, widely cited descriptions of those books. Platform features can change after the check date.
