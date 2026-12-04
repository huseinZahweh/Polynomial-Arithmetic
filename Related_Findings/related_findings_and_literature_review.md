# Literature Review

## Abstract

**Purpose.** This review synthesizes the algorithmic, cryptographic, security, and pedagogical literature behind **Finite Field Lab**, an interactive web workbench for polynomial arithmetic in binary finite fields $GF(2^m)$ targeting $GF(2^{163})$, extensible to $m \in \{233, 239, 283, 409, 571\}$, alongside smaller educational fields ($2 \le m \le 8$). It addresses four research questions:
1. Which algorithms implement $GF(2^m)$ arithmetic, and what are their trade-offs?
2. Where are binary fields used in cryptography, and what is their current standing in standards?
3. Which implementation-security concerns apply, and how do they affect an educational tool?
4. What do comparable platforms offer, and what does learning research recommend?

**Findings.** Across 78 reviewed sources, the underlying polynomial-basis mathematics is settled, and optimized reduction, multiplication, inversion, and irreducibility algorithms all preserve the same visible Shift-and-XOR and Euclidean identities. In cryptographic standards, binary fields remain central to AES ($GF(2^8)$), XTS-AES ($GF(2^{128})$), and GCM/GHASH ($GF(2^{128})$), whereas NIST SP 800-186 (2023) deprecated binary elliptic curves for interoperability and standardization simplification rather than an exploitable break. Transparent educational code conflicts with constant-time execution and therefore must avoid handling secrets. Existing finite-field calculators and cipher visualizers either stop at small degrees, omit step-level working, or focus on a single cipher. Cognitive load theory, engagement taxonomies, retrieval practice, gamification studies, and guard-railed AI tutoring research converge on active, scaffolded interaction paired with learner autonomy.

**Contribution.** The synthesis identifies five design gaps and maps each to implemented components of Finite Field Lab, while highlighting the remaining need for formal classroom evaluation with students.

---

## 1. Introduction

### 1.1 Context and problem

A finite field with $2^m$ elements is realized as polynomials over $GF(2)$ reduced modulo an irreducible polynomial of degree $m$ (Lidl & Niederreiter, 1994). Arithmetic in $GF(2^m)$ underpins major cryptographic constructions:
- the AES S-box and MixColumns transformations over $GF(2^8)$ (Daemen & Rijmen, 2002);
- tweak multiplication in XTS-AES and polynomial hashing in GCM over $GF(2^{128})$ (Dworkin, 2007, 2010);
- elliptic curves over binary fields $E_{2^m}(a,b)$ (Hankerson et al., 2004).

The EECE 455 Project 3 specification requires software performing modulo reduction, inversion, addition, subtraction, multiplication, and division in $GF(2^{163})$, extensible to $m \in \{233, 239, 283, 409, 571\}$, with binary and hexadecimal input and output, plus small textbook verification fields ($2 \le m \le 8$). Designing **Finite Field Lab** to teach as well as compute draws on five literatures: finite-field algebra, algorithm engineering, cryptographic standards, implementation security, and STEM learning design.

### 1.2 Research questions

- **RQ1 (Algorithms):** Which algorithms implement $GF(2^m)$ arithmetic, and what are their trade-offs?
- **RQ2 (Applications):** Where are binary fields used in cryptography, and what is their current standing in the standards?
- **RQ3 (Implementation security):** Which implementation concerns apply, and how do they affect an educational tool?
- **RQ4 (Platforms and pedagogy):** What do comparable platforms offer, and what does learning research recommend?

### 1.3 Scope

| In scope | Out of scope |
| :--- | :--- |
| Binary fields $GF(2^m)$ in polynomial basis; normal-basis methods only where they inform polynomial-basis inversion | Odd-characteristic fields and prime-field ECC, except as contrast |
| Standards specifying binary-field arithmetic (AES, XTS-AES, GCM, binary ECC) | General symmetric/public-key standards not operating over $GF(2^m)$ |
| Platforms that compute or teach finite-field arithmetic | General cryptography courseware without finite-field content |
| Learning research on visualization, worked examples, retrieval practice, gamification, and AI tutoring | Domain-specific learning studies outside STEM |

---

## 2. Synthesis

### 2.1 Key themes

#### Theme 1: Mathematical Foundations and Representation

The mathematical foundation is unified: a finite field of order $q$ exists if and only if $q$ is a prime power, and all finite fields of equal order are isomorphic (Lidl & Niederreiter, 1994, 1996; Mullen & Panario, 2013). Realizing $GF(2^m) = GF(2)[x]/\langle m(x)\rangle$ requires $m(x)$ to be irreducible, where irreducibility over $GF(2)$ plays the role primality plays for modular integers (Shoup, 2008; von zur Gathen & Gerhard, 2013).

Textbooks differ in emphasis rather than mathematics across mathematical treatments (Lidl & Niederreiter, 1996; Mullen & Panario, 2013), algorithmic references (Menezes et al., 1996; Shoup, 2008; von zur Gathen & Gerhard, 2013), and engineering texts (Paar & Pelzl, 2010; Stallings, 2020) aligned with polynomial-basis bit encodings (NIST, 2001). Because bit strings, hexadecimal words, and explicit polynomial terms denote the same object, presenting all three notations concurrently serves every textbook tradition at once.

#### Theme 2: Algorithms as Regroupings of Shifts, XORs, and Reductions

Optimized binary-field algorithms preserve the exact algebraic output of textbook Shift-and-XOR and Euclidean methods by regrouping shifts, XORs, and sparse reductions. NIST and SECG chose sparse trinomials and pentanomials such as $x^{163}+x^7+x^6+x^3+1$ so modular reduction costs only a few shifts and XORs per word (Certicom Research, 2010; NIST, 2013; Schroeppel et al., 1995), generalized to word-level routines across all NIST binary moduli (Hankerson et al., 2000).

Multiplication exhibits the same equivalence across comb, Montgomery, carry-less multiply, Mastrovito, and Karatsuba methods (Gueron & Kounavis, 2010; Halbutogullari & Koç, 2000; Koç & Acar, 1998; Mastrovito, 1989; Xie et al., 2017), as well as recent FPGA modular multipliers (Kumari et al., 2025) and sub-quadratic $O(m^{\log_2 3})$ reversible quantum multiplication circuits (Yosri et al., 2025). Inversion splits between Extended Euclidean variants that directly mirror Bézout step tables (Menezes et al., 1996; Schroeppel et al., 1995) and Fermat-based Itoh-Tsujii exponentiation suited to hardware with fast multipliers (Guajardo & Paar, 2002; Itoh & Tsujii, 1988). Irreducibility testing builds on Berlekamp (1967), Cantor and Zassenhaus (1981), Rabin (1980), and Ben-Or (1981), with Gao and Panario (1997) sharpening Rabin's cost bound by a $\log n$ factor and analyzing factor probabilities that motivate early-exit Frobenius GCD checkpoints.

Because every fast method preserves the canonical result, Finite Field Lab separates presentation from scale cleanly: full step-by-step Shift-and-XOR and Stallings Table 4.7 traces execute for operands up to 4,096 bits, while linear-time sparse/table block folding reduces arbitrary inputs up to 4,194,304 bits before core arithmetic runs.

#### Theme 3: Cryptographic Applications and Standards Status

Symmetric modes provide the durable operational foundation for binary-field arithmetic:
- **AES ($GF(2^8)$):** Byte inversion and MixColumns constant multiplication modulo `0x11B` remain standardized in FIPS 197 (Daemen & Rijmen, 2002, 2020; NIST, 2001, 2023a).
- **XTS-AES ($GF(2^{128})$):** Storage-sector tweak progression multiplies sequentially by $\alpha = x$ modulo $x^{128}+x^7+x^2+x+1$ (Dworkin, 2010; IEEE, 2008, 2019; Rogaway, 2004).
- **GCM / GHASH ($GF(2^{128})$):** Authenticated encryption evaluates universal hashing over $GF(2^{128})$ (Dworkin, 2007; McGrew & Viega, 2004).

By contrast, elliptic curves over binary fields (Koblitz, 1987; Miller, 1986), whose group laws reduce to field addition, multiplication, and inversion (Cohen & Frey, 2005; Hankerson et al., 2004; López & Dahab, 1999a, 1999b) and which NIST standardized in FIPS 186-4 (NIST, 2013), underwent a policy shift. While Gaudry et al. (2002) demonstrated Weil-descent weaknesses on composite extension degrees, standardized prime-degree curves avoided that weakness, and NIST SP 800-186 later marked binary curves "deprecated" primarily to simplify curve standards and interoperability rather than due to a practical cryptanalytic break (Chen et al., 2023; NIST, 2023b). Finite Field Lab therefore grounds binary-field motivation in active symmetric modes (AES S-box, XTS-AES, GCM/GHASH) while teaching NIST B-163 binary ECC alongside Stallings Chapter 10 in its historical and algorithmic context.

#### Theme 4: Implementation Security Versus Educational Transparency

Secret-dependent execution timing leaks cryptographic keys (Kocher, 1996), driving production libraries toward bitsliced constant-time GCM implementations (Käsper & Schwabe, 2009) and hardware carry-less multiplication instructions (Gueron & Kounavis, 2010). Conversely, teaching arithmetic requires inspecting data-dependent branches: skipping zero multiplier bits, signaling degree overflows, and halting Extended Euclid early.

At the same time, carry-free XOR and shift steps map directly to compact hardware architectures for wireless sensors, RFID processors, and low-area $GF(2^{163})$ FPGAs (Batina et al., 2006; Imran et al., 2018; Lee et al., 2008; Liu et al., 2014). Finite Field Lab resolves the security-versus-transparency tension by disclosing explicitly in its Lab Guide knowledge base that the platform skips zero bits for pedagogical clarity and must not be used on real secrets, turning side-channel awareness into part of the curriculum.

#### Theme 5: Existing Platforms and the Scale-Versus-Explanation Trade-Off

Existing software splits along three axes:
1. **Programming environments:** MATLAB `gf` stops at $m = 16$ (MathWorks, 2026), while SageMath and Python's `galois` handle arbitrary fields via code without step-by-step pedagogy (Hostetter, 2026; The Sage Developers, 2026).
2. **Web calculators:** MiniWebtool stops at $GF(2^6)$ (MiniWebtool, 2026), and the UNB calculator covers up to $m = 8$ with final values only (Tervo, 2013).
3. **Cipher visualizers:** AESvisual (Ma et al., 2016), ECvisual (Tao et al., 2012), and CrypTool-Online AES (CrypTool Project, 2026) focus on single-cipher workflows. Notably, student feedback on AESvisual reported that it "did not explain the multiplication and addition over $GF(2^8)$," leading its authors to conclude that "$GF(2^8)$ arithmetic presentation requires improvement" (Ma et al., 2016). Because that evaluation was a single-site, developer-run small survey, it highlights a concrete instructional need rather than establishing causal gains.

#### Theme 6: Active Engagement, Worked Examples, and the Expertise Boundary

Visualization research demonstrates that *how* learners interact matters more than *what* is rendered (Hundhausen et al., 2002): algorithm visualization offers little benefit unless paired with active learning tasks (Naps et al., 2002). Cognitive load theory shows that step-labelled worked examples outperform unguided problem solving for novices by limiting extraneous load (Atkinson et al., 2000; Sweller & Cooper, 1985), while low-stakes testing strengthens long-term retention through retrieval practice (Roediger & Karpicke, 2006).

However, the expertise reversal effect warns that heavy scaffolding loses effectiveness and can hinder experienced learners once schemas mature (Kalyuga et al., 2003). Consequently, a platform must couple step-by-step traces and structured sandboxes for novices with compact result views and fast direct calculation paths for advanced users.

#### Theme 7: Gamification and Guard-Railed AI Guidance

Empirical evidence on gamification and AI tutors is conditional on design quality. Meta-analyses report small positive average effects for gamification on cognitive ($g = .49$), motivational ($g = .36$), and behavioral ($g = .25$) outcomes, though only cognitive gains remained consistent across rigorous studies (Sailer & Homner, 2020), and reviews emphasize contextual dependence (Deterding et al., 2011; Hamari et al., 2014). Conversely, a longitudinal classroom study found declining intrinsic motivation and satisfaction when social-comparison leaderboards were used (Hanus & Fox, 2015).

Similarly, AI tutoring meta-analyses (Wu & Yu, 2024), randomized controlled trials (Kestin et al., 2025), and course-grounded tools such as Harvard's CS50 AI (Liu et al., 2024) show strong learning benefits when systems guide reasoning rather than hand out unvetted answers, whereas systematic reviews highlight hallucination and over-reliance risks (Kuhail et al., 2023; Okonkwo & Ade-Ibijola, 2021). In a large high-school field experiment, unrestricted GPT-4 lowered later unaided exam scores by 17%, whereas a guard-railed tutor largely eliminated that harm (Bastani et al., 2025), aligning with retrieval-augmented grounding practices (Lewis et al., 2020). Finite Field Lab reflects both findings: **Field Quest** emphasizes personal bests, optimal BFS-computed par hints, and per-move explanations without competitive leaderboards, while **Lab Guide** grounds answers in a vetted knowledge base and exact local engine computation, using an optional OpenAI fallback only under strict scope, rate, and prompt-injection guardrails.

---

### 2.2 Contradictions and resolutions

| Topic | Claim A | Claim B | Resolution |
| :--- | :--- | :--- | :--- |
| Binary ECC security vs. standardization rationale | Weil-descent polynomial systems could yield low complexity on some binary ECC parameters (Petit & Quisquater, 2012) | Complexity conjectures rest on unproven assumptions (Galbraith & Gaudry, 2016); NIST's deprecation cites interoperability rather than an attack (Chen et al., 2023) | **Conditional:** standardized prime-degree curves are not practically broken; deprecation motivates framing binary ECC historically alongside active symmetric standards |
| Gamification motivation and learning outcomes | Gamification shows small positive average effects (Hamari et al., 2014; Sailer & Homner, 2020) | A gamified course with social comparison lowered intrinsic motivation and satisfaction (Hanus & Fox, 2015) | **Design-dependent:** tie challenges directly to domain mastery and avoid public competitive leaderboards |
| AI tutor benefits vs. unguided dependency | Guard-railed educational chatbots and tutors improve learning (Kestin et al., 2025; Liu et al., 2024; Wu & Yu, 2024) | Unrestricted generative AI reduced later unaided performance by 17% (Bastani et al., 2025) | **Design-dependent:** restrict AI assistance to grounded, scoped explanations and guided workflows rather than unvetted answer generation |
| Extended Euclid vs. Itoh-Tsujii inversion | Extended Euclid is transparent and aligns with Stallings Table 4.7 (Menezes et al., 1996; Stallings, 2020) | Itoh-Tsujii reuses a fast hardware multiplier in $O(\log m)$ multiplications (Guajardo & Paar, 2002; Itoh & Tsujii, 1988) | **Context-dependent:** software pedagogy favors Extended Euclid; multiplier-centric hardware favors Itoh-Tsujii |
| Worked examples vs. expertise reversal | Worked examples and subgoal labels outperform unguided problem solving for novices (Atkinson et al., 2000; Sweller & Cooper, 1985) | Novice scaffolding can impair experienced learners (Kalyuga et al., 2003) | **Expertise-dependent:** default to navigable step breakdowns for novices while allowing one-click inspection, All steps grid, Classic table, or direct result export for advanced users |
| Binary ECC recommendation vs. deprecation | Binary curves ($163$ to $571$ bits) were specified in NIST FIPS 186-4 and SEC 2 (Certicom Research, 2010; NIST, 2013) | Binary curves are now marked deprecated in NIST SP 800-186 (Chen et al., 2023) | **Temporal:** SP 800-186 supersedes earlier recommendations for new deployments while preserving algebraic compatibility for coursework |

---

### 2.3 Knowledge gaps

| # | Gap | Type | Evidence | Platform response |
| :---: | :--- | :--- | :--- | :--- |
| G1 | No existing platform combines full cryptographic field sizes with step-by-step arithmetic explanation | Tooling | Theme 5: tools stop at $m \le 16$, omit step derivation, or cover single ciphers; AESvisual students requested explanations of $GF(2^8)$ arithmetic (Ma et al., 2016) | 13 configured fields ($2 \le m \le 8$ plus $m \in \{163, 233, 239, 283, 409, 571\}$); arbitrary inputs up to 4,194,304 bits; Shift-and-XOR, modulo reduction, Table 4.7 EEA, and irreducibility traces |
| G2 | Passive visualizations fail to produce deep learning | Methodological | Hundhausen et al. (2002); Naps et al. (2002) | Visual lab bit-tile toggles and Shift-and-XOR belt, 7 lessons with interactive sandboxes and self-checks, and Field Quest (Bit Vault, Bit Runner, Lightning Round) |
| G3 | Relying solely on binary ECC to motivate large binary fields lags current standards guidance | Temporal | Chen et al. (2023); Dworkin (2007, 2010); NIST (2023a, 2023b) | Applications prioritize active symmetric modes (AES S-box in $GF(2^8)$, XTS-AES and GCM/GHASH in $GF(2^{128})$) alongside NIST B-163 ECC per Stallings Ch. 10 |
| G4 | Pedagogically transparent execution cannot be constant-time | Security vs. pedagogy | Käsper & Schwabe (2009); Kocher (1996) | Explicitly documented in the Lab Guide knowledge base as an educational limitation and teaching contrast against production hardware/bitsliced code |
| G5 | No empirical student learning-outcome evaluation exists yet for large-field arithmetic tools | Empirical | Platform reports remain small-scale developer surveys or un-evaluated tools (Ma et al., 2016; Tao et al., 2012), while game and AI gains depend strictly on design | **Open:** a controlled pre-test/post-test classroom study remains the primary empirical next step |

---

### 2.4 Theoretical integration

Three learning-science frameworks unify Finite Field Lab's pedagogy:
1. **Cognitive load theory** (Kalyuga et al., 2003; Sweller & Cooper, 1985) motivates subgoal-labelled step cards (Step view) for novices alongside All steps grid, Classic table, and direct Result export for experienced users.
2. **The engagement taxonomy** (Hundhausen et al., 2002; Naps et al., 2002) motivates moving learners from passive viewing into changing inputs, toggling coefficient tiles in Visual lab, predicting overflow reductions, and exploring factor witnesses in Modulus explorer.
3. **Retrieval practice** (Roediger & Karpicke, 2006) motivates embedded section self-checks across all 7 lessons and instant-feedback Lightning Round quizzes.

Gamification (**Field Quest**) and guard-railed guidance (**Lab Guide**) amplify engagement and conceptual navigation without replacing cognitive effort (Bastani et al., 2025; Sailer & Homner, 2020), while Themes 2 and 3 confirm that transparent schoolbook traces faithfully mirror the algebraic semantics of production cryptographic arithmetic.

---

### 2.5 Comparison with similar platforms

Entries summarize documented or observed capabilities of each tool; "Not stated" indicates no public documentation of that capability.

| Platform | Largest binary field | Shows each step | Cryptographic sizes (163 to 571 bits) | Lessons and self-checks | Game | Built-in guide | Crypto applications |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| MATLAB `gf` (MathWorks, 2026) | $GF(2^{16})$ | No | No | No | No | No | No |
| SageMath (The Sage Developers, 2026) | Arbitrary | No (programming environment) | By programming | No | No | No | By programming |
| `galois` library (Hostetter, 2026) | Arbitrary | Not stated | By programming | No | No | No | Reed-Solomon, BCH |
| MiniWebtool (2026) | $GF(2^6)$ | Yes (stated) | No | No | No | No | No |
| UNB calculator (Tervo, 2013) | $GF(2^8)$ | No (final results) | No | Course notes | No | No | No |
| AESvisual (Ma et al., 2016) | $GF(2^8)$ only | Yes, for AES | No | Practice mode | No | No | AES only |
| ECvisual (Tao et al., 2012) | Not stated | Yes, for ECC | Not stated | Not stated | No | No | ECC only |
| CrypTool-Online AES (CrypTool Project, 2026) | $GF(2^8)$ inside AES | Byte dependencies | No | Not stated | No | No | AES only |
| **Finite Field Lab** | **$GF(2^{571})$, 13 fields; operands up to 4,194,304 bits** | **Yes: Shift-and-XOR, reduction, Table 4.7 EEA, irreducibility checkpoints** | **Yes, all six standard degrees** | **7 structured lessons, sandboxes, self-checks, timed quiz** | **Field Quest (Bit Vault, Bit Runner, Lightning Round)** | **Lab Guide (curated knowledge base, local math, optional grounded AI)** | **XTS-AES, GCM/GHASH, binary ECC, AES S-box** |

**Distinctiveness.** Among the platforms compared, Finite Field Lab uniquely combines:
1. step-level arithmetic explanation across small educational fields ($2 \le m \le 8$) and all six standard NIST/SECG sizes ($163$ to $571$ bits);
2. explicit visualization of the underlying $GF(2^m)$ operations themselves (Visual lab, Step view, derivation popups), addressing the gap identified in AESvisual feedback (Ma et al., 2016);
3. four integrated cryptographic applications (XTS-AES, GCM/GHASH, Binary ECC, AES S-box) backed by one shared engine;
4. interactive pedagogy (Field Quest, 7 lessons, Modulus explorer, and the guard-railed Lab Guide), plus runtime multiplicative-back verification of inverses and quotients and an automated 10,000-case independent verification audit against an MSB-first Horner reference.

Unlike AESvisual, Finite Field Lab does not yet have a controlled student learning evaluation (Gap G5).

---

## References

Atkinson, R. K., Derry, S. J., Renkl, A., & Wortham, D. (2000). Learning from examples: Instructional principles from the worked examples research. *Review of Educational Research, 70*(2), 181–214. https://doi.org/10.2307/1170661

Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. *Proceedings of the National Academy of Sciences, 122*(26), Article e2422633122. https://doi.org/10.1073/pnas.2422633122

Batina, L., Mentens, N., Sakiyama, K., Preneel, B., & Verbauwhede, I. (2006). Low-cost elliptic curve cryptography for wireless sensor networks. In *Security and Privacy in Ad-Hoc and Sensor Networks (ESAS 2006)* (Lecture Notes in Computer Science, Vol. 4357, pp. 6–17). Springer. https://doi.org/10.1007/11964254_3

Ben-Or, M. (1981). Probabilistic algorithms in finite fields. In *22nd Annual Symposium on Foundations of Computer Science* (pp. 394–398). IEEE. https://doi.org/10.1109/SFCS.1981.37

Berlekamp, E. R. (1967). Factoring polynomials over finite fields. *Bell System Technical Journal, 46*(8), 1853–1859. https://doi.org/10.1002/j.1538-7305.1967.tb03174.x

Cantor, D. G., & Zassenhaus, H. (1981). A new algorithm for factoring polynomials over finite fields. *Mathematics of Computation, 36*(154), 587–592. https://doi.org/10.1090/S0025-5718-1981-0606517-5

Certicom Research. (2010). *SEC 2: Recommended elliptic curve domain parameters* (Version 2.0). Standards for Efficient Cryptography Group. https://www.secg.org/sec2-v2.pdf

Chen, L., Moody, D., Regenscheid, A., Robinson, A., & Randall, K. (2023). *Recommendations for discrete logarithm-based cryptography: Elliptic curve domain parameters* (NIST Special Publication 800-186). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-186

Cohen, H., & Frey, G. (Eds.). (2005). *Handbook of elliptic and hyperelliptic curve cryptography*. Chapman & Hall/CRC. https://doi.org/10.1201/9781420034981

CrypTool Project. (2026). *AES (step-by-step)* [Web application]. CrypTool-Online. https://www.cryptool.org/en/cto/aes-step-by-step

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

Hanus, M. D., & Fox, J. (2015). Assessing the effects of gamification in the classroom: A longitudinal study on intrinsic motivation, social comparison, satisfaction, effort, and academic performance. *Computers & Education, 80*, 152–161. https://doi.org/10.1016/j.compedu.2014.08.019

Hostetter, M. (2026). *galois: A performant NumPy extension for Galois fields and their applications* (Version 0.4.11) [Computer software]. https://github.com/mhostetter/galois

Hundhausen, C. D., Douglas, S. A., & Stasko, J. T. (2002). A meta-study of algorithm visualization effectiveness. *Journal of Visual Languages & Computing, 13*(3), 259–290. https://doi.org/10.1006/jvlc.2002.0237

Imran, M., Rashid, M., & Shafi, I. (2018). Lopez Dahab based elliptic crypto processor (ECP) over GF(2^163) for low-area applications on FPGA. In *2018 International Conference on Engineering and Emerging Technologies (ICEET)* (pp. 1–6). IEEE. https://doi.org/10.1109/ICEET1.2018.8338645

Institute of Electrical and Electronics Engineers. (2008). *IEEE standard for cryptographic protection of data on block-oriented storage devices* (IEEE Std 1619-2007). https://doi.org/10.1109/IEEESTD.2008.4493450

Institute of Electrical and Electronics Engineers. (2019). *IEEE standard for cryptographic protection of data on block-oriented storage devices* (IEEE Std 1619-2018). https://doi.org/10.1109/IEEESTD.2019.8637988

Itoh, T., & Tsujii, S. (1988). A fast algorithm for computing multiplicative inverses in GF(2^m) using normal bases. *Information and Computation, 78*(3), 171–177. https://doi.org/10.1016/0890-5401(88)90024-7

Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. *Educational Psychologist, 38*(1), 23–31. https://doi.org/10.1207/S15326985EP3801_4

Käsper, E., & Schwabe, P. (2009). Faster and timing-attack resistant AES-GCM. In *Cryptographic Hardware and Embedded Systems (CHES 2009)* (Lecture Notes in Computer Science, Vol. 5747, pp. 1–17). Springer. https://doi.org/10.1007/978-3-642-04138-9_1

Kestin, G., Miller, K., Klales, A., Milbourne, T., & Ponti, G. (2025). AI tutoring outperforms in-class active learning: An RCT introducing a novel research-based design in an authentic educational setting. *Scientific Reports, 15*, Article 17458. https://doi.org/10.1038/s41598-025-97652-6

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

MathWorks. (2026). *gf: Create Galois field array* [Software documentation, Communications Toolbox]. https://www.mathworks.com/help/comm/ref/gf.html

McGrew, D. A., & Viega, J. (2004). The security and performance of the Galois/Counter Mode (GCM) of operation. In *Progress in Cryptology (INDOCRYPT 2004)* (Lecture Notes in Computer Science, Vol. 3348, pp. 343–355). Springer. https://doi.org/10.1007/978-3-540-30556-9_27

Menezes, A. J., van Oorschot, P. C., & Vanstone, S. A. (1996). *Handbook of applied cryptography*. CRC Press. https://doi.org/10.1201/9781439821916

Miller, V. S. (1986). Use of elliptic curves in cryptography. In *Advances in Cryptology (CRYPTO '85)* (Lecture Notes in Computer Science, Vol. 218, pp. 417–426). Springer. https://doi.org/10.1007/3-540-39799-X_31

MiniWebtool. (2026). *Ring and field calculator* [Web application]. https://miniwebtool.com/ring-and-field-calculator/

Mullen, G. L., & Panario, D. (2013). *Handbook of finite fields*. Chapman and Hall/CRC. https://doi.org/10.1201/b15006

Naps, T. L., Rößling, G., Almstrum, V., Dann, W., Fleischer, R., Hundhausen, C., Korhonen, A., Malmi, L., McNally, M., Rodger, S., & Velázquez-Iturbide, J. Á. (2002). Exploring the role of visualization and engagement in computer science education. In *Working Group Reports from ITiCSE on Innovation and Technology in Computer Science Education* (pp. 131–152). ACM. https://doi.org/10.1145/960568.782998

National Institute of Standards and Technology. (2001). *Advanced Encryption Standard (AES)* (Federal Information Processing Standards Publication 197). https://doi.org/10.6028/NIST.FIPS.197

National Institute of Standards and Technology. (2013). *Digital Signature Standard (DSS)* (Federal Information Processing Standards Publication 186-4). https://doi.org/10.6028/NIST.FIPS.186-4

National Institute of Standards and Technology. (2023a). *Advanced Encryption Standard (AES)* (Federal Information Processing Standards Publication 197, updated). https://doi.org/10.6028/NIST.FIPS.197-upd1

National Institute of Standards and Technology. (2023b). *Digital Signature Standard (DSS)* (Federal Information Processing Standards Publication 186-5). https://doi.org/10.6028/NIST.FIPS.186-5

Okonkwo, C. W., & Ade-Ibijola, A. (2021). Chatbots applications in education: A systematic review. *Computers and Education: Artificial Intelligence, 2*, Article 100033. https://doi.org/10.1016/j.caeai.2021.100033

Paar, C., & Pelzl, J. (2010). *Understanding cryptography: A textbook for students and practitioners*. Springer. https://doi.org/10.1007/978-3-642-04101-3

Petit, C., & Quisquater, J.-J. (2012). On polynomial systems arising from a Weil descent. In *Advances in Cryptology (ASIACRYPT 2012)* (Lecture Notes in Computer Science, Vol. 7658, pp. 451–466). Springer. https://doi.org/10.1007/978-3-642-34961-4_28

Rabin, M. O. (1980). Probabilistic algorithms in finite fields. *SIAM Journal on Computing, 9*(2), 273–280. https://doi.org/10.1137/0209024

Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science, 17*(3), 249–255. https://doi.org/10.1111/j.1467-9280.2006.01693.x

Rogaway, P. (2004). Efficient instantiations of tweakable blockciphers and refinements to modes OCB and PMAC. In *Advances in Cryptology (ASIACRYPT 2004)* (Lecture Notes in Computer Science, Vol. 3329, pp. 16–31). Springer. https://doi.org/10.1007/978-3-540-30539-2_2

The Sage Developers. (2026). *SageMath, the Sage Mathematics Software System* [Computer software]. https://www.sagemath.org/

Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. *Educational Psychology Review, 32*(1), 77–112. https://doi.org/10.1007/s10648-019-09498-w

Schroeppel, R., Orman, H., O'Malley, S., & Spatscheck, O. (1995). Fast key exchange with elliptic curve systems. In *Advances in Cryptology (CRYPTO '95)* (Lecture Notes in Computer Science, Vol. 963, pp. 43–56). Springer. https://doi.org/10.1007/3-540-44750-4_4

Shoup, V. (2008). *A computational introduction to number theory and algebra* (2nd ed.). Cambridge University Press. https://doi.org/10.1017/CBO9780511814549

Stallings, W. (2020). *Cryptography and network security: Principles and practice* (8th ed.). Pearson.

Sweller, J., & Cooper, G. A. (1985). The use of worked examples as a substitute for problem solving in learning algebra. *Cognition and Instruction, 2*(1), 59–89. https://doi.org/10.1207/s1532690xci0201_3

Tao, J., Ma, J., Keranen, M., Mayo, J., & Shene, C.-K. (2012). ECvisual: A visualization tool for elliptic curve based ciphers. In *Proceedings of the 43rd ACM Technical Symposium on Computer Science Education (SIGCSE '12)* (pp. 571–576). ACM. https://doi.org/10.1145/2157136.2157298

Tervo, R. (2013). *GF(2^m) calculator* [Web application]. ECE4253 Digital Communications, University of New Brunswick. https://www.ece.unb.ca/cgi-bin/tervo/calc2.pl

Wu, R., & Yu, Z. (2024). Do AI chatbots improve students learning outcomes? Evidence from a meta-analysis. *British Journal of Educational Technology, 55*(1), 10–33. https://doi.org/10.1111/bjet.13334

Xie, J., Meher, P. K., Sun, M., Li, Y., Zeng, B., & Mao, Z.-H. (2017). Efficient FPGA implementation of low-complexity systolic Karatsuba multiplier over GF(2^m) based on NIST polynomials. *IEEE Transactions on Circuits and Systems I: Regular Papers, 64*(7), 1815–1825. https://doi.org/10.1109/TCSI.2017.2677962

Yosri, N., Gavinsky, D., & Maslov, D. (2025). *Asymptotic yet practical optimization of quantum circuits implementing GF(2^m) multiplication and division operations* (arXiv:2511.20618) [Preprint]. arXiv. https://arxiv.org/abs/2511.20618

---

## Appendix A: Annotated Bibliography (Core Sources)

**Stallings, W. (2020).** *Cryptography and network security* (8th ed.).
- **Relevance:** Course textbook defining the required binary-field operations and the Table 4.7 Extended Euclid layout.
- **Key findings:** Presents $GF(2^m)$ in polynomial basis with Shift-and-XOR multiplication and Extended Euclid inversion, alongside AES, XTS-AES, binary ECC, and GCM.
- **Contribution:** Serves as the primary pedagogical reference reproduced by the platform's step traces and worked tables.

**Chen, L., et al. (2023).** NIST SP 800-186.
- **Relevance:** Current NIST standardization status of binary elliptic curves (RQ2).
- **Key findings:** Notes that although specifications for binary-field curves remain included, those curves are now deprecated and may be removed in a future revision to simplify standards and improve interoperability.
- **Contribution:** Clarifies why symmetric modes (AES, XTS-AES, GCM) remain the active practical anchor while binary ECC is taught in its standardized course and legacy context (Gap G3).

**Hankerson, D., López Hernandez, J., & Menezes, A. (2000).**
- **Relevance:** Word-level binary-field arithmetic optimization (RQ1).
- **Key findings:** Benchmarks software binary-curve implementations, detailing fast sparse-modulus reduction for NIST trinomials and pentanomials.
- **Contribution:** Underpins the platform's linear-time block reduction of arbitrarily large inputs prior to standard calculation.

**Gao, S., & Panario, D. (1997).**
- **Relevance:** Finite-field irreducibility testing (RQ1).
- **Key findings:** Improves Rabin's irreducibility test bound by a $\log n$ factor and analyzes the distribution of polynomials lacking small-degree factors.
- **Contribution:** Supports the Frobenius GCD checkpoints and early-rejection behavior in Modulus explorer.

**Petit, C., & Quisquater, J.-J. (2012)** and **Galbraith, S. D., & Gaudry, P. (2016).**
- **Relevance:** Security analysis of binary-field elliptic curve discrete logarithms (RQ2).
- **Key findings:** Petit and Quisquater conjecture low complexity for Weil-descent polynomial systems, whereas Galbraith and Gaudry critically review summation-polynomial complexity assumptions.
- **Contribution:** Resolves the security question around binary ECC: the theoretical threat remains conjectural, leaving interoperability rather than an attack as NIST's deprecation driver.

**Ma, J., et al. (2016).** AESvisual.
- **Relevance:** Closest evaluated cryptographic visualization platform (RQ4).
- **Key findings:** Provides AES demonstration and practice modes with $GF(2^8)$ views; in a single-site, developer-run small classroom survey, student feedback reported that it "did not explain the multiplication and addition over $GF(2^8)$," and the authors noted that "$GF(2^8)$ arithmetic presentation requires improvement."
- **Contribution:** Supplies direct empirical motivation for explaining binary-field operations step by step (Gap G1).

**Hundhausen, C. D., et al. (2002)** and **Naps, T. L., et al. (2002).**
- **Relevance:** Active learning with algorithm visualizations (RQ4).
- **Key findings:** How learners engage with a visualization affects learning outcomes more than visual fidelity alone; visualization requires active engagement tasks to be effective.
- **Contribution:** Motivates interactive bit tiles, editable step sandboxes, and puzzles over static animations (Gap G2).

**Kalyuga, S., et al. (2003).**
- **Relevance:** Boundary condition on worked-example scaffolding (RQ4).
- **Key findings:** Instructional scaffolding designed for novices can lose effectiveness or become counterproductive for experienced learners.
- **Contribution:** Motivates pairing step-by-step traces with All steps grid, Classic table, and direct Result export paths.

**Sailer, M., & Homner, L. (2020)** and **Hanus, M. D., & Fox, J. (2015).**
- **Relevance:** Gamification design trade-offs in STEM education (RQ4).
- **Key findings:** Sailer and Homner find small positive average cognitive, motivational, and behavioral effects (with cognitive gains robust in stricter designs), whereas Hanus and Fox report reduced motivation and satisfaction over time in a leaderboard-driven gamified course.
- **Contribution:** Guides Field Quest toward personal bests, hints, and conceptual explanations without competitive public leaderboards.

**Wu, R., & Yu, Z. (2024); Kestin, G., et al. (2025); Bastani, H., et al. (2025).**
- **Relevance:** Pedagogical design and guardrails for AI tutors (RQ4).
- **Key findings:** Controlled studies show positive learning effects for structured AI tutoring (Wu & Yu; Kestin et al.), while unrestricted GPT-4 lowered later unaided exam scores by 17% in high-school math until guardrails were added (Bastani et al.).
- **Contribution:** Shapes the Lab Guide's curated knowledge base, exact local engine computation, and scoped prompt-injection safeguards.

**Liu, R., et al. (2024).** CS50 AI.
- **Relevance:** Large-scale course-specific AI assistant deployment (RQ4).
- **Key findings:** Course-tailored tools built to guide students toward solutions rather than give direct answers were deployed broadly across summer, online, and campus cohorts and perceived positively as tutoring aids in a developer-run deployment study.
- **Contribution:** Provides a practical model for a scoped, curriculum-aligned course assistant.

---

## Appendix B: Literature Matrix

Themes: **T1** Foundations · **T2** Algorithms · **T3** Applications and standards status · **T4** Implementation security and hardware · **T5** Comparable platforms · **T6** Learning design · **T7** Gamification and AI guidance.
Symbols: ✓ supports the theme's main finding · ✗ provides counter-evidence · - not addressed.

Theme claims tested: **T1** $GF(2^m)$ is $GF(2)[x]$ modulo an irreducible $m(x)$ · **T2** optimized algorithms regroup Shift-and-XOR and reduction · **T3** binary-field arithmetic remains in current standards; binary ECC is deprecated for standardization reasons, not broken · **T4** data-dependent field arithmetic leaks timing; carry-free arithmetic suits small hardware · **T5** existing platforms trade scale against explanation · **T6** engagement, worked examples, and retrieval practice improve learning · **T7** gamification and AI guidance improve learning.

| Source | Year | Class | T1 | T2 | T3 | T4 | T5 | T6 | T7 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Atkinson | 2000 | Education review/meta-analysis | - | - | - | - | - | ✓ | - |
| Bastani | 2025 | Education experiment | - | - | - | - | - | - | ✗ |
| Batina | 2006 | Peer-reviewed algorithm/theory | - | - | - | ✓ | - | - | - |
| Ben-Or | 1981 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Berlekamp | 1967 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Cantor | 1981 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Certicom Research | 2010 | Standard/report | - | ✓ | ✓ | - | - | - | - |
| Chen | 2023 | Standard/report | - | - | ✓ | - | - | - | - |
| Cohen | 2005 | Book/handbook | - | - | ✓ | - | - | - | - |
| CrypTool Project | 2026 | Software/platform | - | - | - | - | ✓ | - | - |
| Daemen | 2002 | Book/handbook | - | - | ✓ | - | - | - | - |
| Daemen | 2020 | Book/handbook | - | - | ✓ | - | - | - | - |
| Deterding | 2011 | Conceptual/working group | - | - | - | - | - | - | ✓ |
| Dworkin | 2007 | Standard/report | - | - | ✓ | - | - | - | - |
| Dworkin | 2010 | Standard/report | - | - | ✓ | - | - | - | - |
| Galbraith | 2016 | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| Gao | 1997 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Gathen | 2013 | Book/handbook | ✓ | ✓ | - | - | - | - | - |
| Gaudry, Hess | 2002 | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| Guajardo | 2002 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Gueron | 2010 | Peer-reviewed algorithm/theory | - | ✓ | - | ✓ | - | - | - |
| Halbutogullari | 2000 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Hamari | 2014 | Education review/meta-analysis | - | - | - | - | - | - | ✓ |
| Hankerson | 2000 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Hankerson | 2004 | Book/handbook | - | ✓ | ✓ | - | - | - | - |
| Hanus | 2015 | Education experiment | - | - | - | - | - | - | ✗ |
| Hostetter | 2026 | Software/platform | - | - | - | - | ✓ | - | - |
| Hundhausen | 2002 | Education review/meta-analysis | - | - | - | - | - | ✓ | - |
| IEEE | 2008 | Standard/report | - | - | ✓ | - | - | - | - |
| IEEE | 2019 | Standard/report | - | - | ✓ | - | - | - | - |
| Imran | 2018 | Peer-reviewed algorithm/theory | - | - | - | ✓ | - | - | - |
| Itoh | 1988 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Kalyuga | 2003 | Conceptual/working group | - | - | - | - | - | ✗ | - |
| Käsper | 2009 | Peer-reviewed algorithm/theory | - | - | - | ✓ | - | - | - |
| Kestin | 2025 | Education experiment | - | - | - | - | - | - | ✓ |
| Koblitz | 1987 | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| Koç | 1998 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Kocher | 1996 | Peer-reviewed algorithm/theory | - | - | - | ✓ | - | - | - |
| Kuhail | 2023 | Education review/meta-analysis | - | - | - | - | - | - | ✓ |
| Kumari | 2025 | Preprint | - | ✓ | - | - | - | - | - |
| Lee | 2008 | Peer-reviewed algorithm/theory | - | - | - | ✓ | - | - | - |
| Lewis | 2020 | Preprint | - | - | - | - | - | - | ✓ |
| Lidl | 1994 | Book/handbook | ✓ | - | - | - | - | - | - |
| Lidl | 1996 | Book/handbook | ✓ | - | - | - | - | - | - |
| Liu | 2014 | Peer-reviewed algorithm/theory | - | - | - | ✓ | - | - | - |
| Liu | 2024 | Tool/deployment report | - | - | - | - | - | - | ✓ |
| López | 1999a | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| López | 1999b | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| Ma | 2016 | Tool/deployment report | - | - | - | - | ✓ | ✓ | - |
| Mastrovito | 1989 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| MathWorks | 2026 | Software/platform | - | - | - | - | ✓ | - | - |
| McGrew | 2004 | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| Menezes | 1996 | Book/handbook | ✓ | ✓ | - | - | - | - | - |
| Miller | 1986 | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| MiniWebtool | 2026 | Software/platform | - | - | - | - | ✓ | - | - |
| Mullen | 2013 | Book/handbook | ✓ | - | - | - | - | - | - |
| Naps | 2002 | Conceptual/working group | - | - | - | - | - | ✓ | - |
| NIST | 2001 | Standard/report | ✓ | - | ✓ | - | - | - | - |
| NIST | 2013 | Standard/report | - | ✓ | ✓ | - | - | - | - |
| NIST | 2023a | Standard/report | - | - | ✓ | - | - | - | - |
| NIST | 2023b | Standard/report | - | - | ✓ | - | - | - | - |
| Okonkwo | 2021 | Education review/meta-analysis | - | - | - | - | - | - | ✓ |
| Paar and Pelzl | 2010 | Book/handbook | ✓ | ✓ | - | - | - | - | - |
| Petit | 2012 | Peer-reviewed algorithm/theory | - | - | ✗ | - | - | - | - |
| Rabin | 1980 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Roediger | 2006 | Education experiment | - | - | - | - | - | ✓ | - |
| Rogaway | 2004 | Peer-reviewed algorithm/theory | - | - | ✓ | - | - | - | - |
| Sage Developers | 2026 | Software/platform | - | - | - | - | ✓ | - | - |
| Sailer | 2020 | Education review/meta-analysis | - | - | - | - | - | - | ✓ |
| Schroeppel | 1995 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Shoup | 2008 | Book/handbook | ✓ | - | - | - | - | - | - |
| Stallings | 2020 | Book/handbook | ✓ | ✓ | ✓ | - | - | - | - |
| Sweller | 1985 | Education experiment | - | - | - | - | - | ✓ | - |
| Tao | 2012 | Tool/deployment report | - | - | - | - | ✓ | - | - |
| Tervo | 2013 | Software/platform | - | - | - | - | ✓ | - | - |
| Wu | 2024 | Education review/meta-analysis | - | - | - | - | - | - | ✓ |
| Xie | 2017 | Peer-reviewed algorithm/theory | - | ✓ | - | - | - | - | - |
| Yosri | 2025 | Preprint | - | ✓ | - | - | - | - | - |
| **Totals** | | | **9✓ 0✗** | **23✓ 0✗** | **23✓ 1✗** | **7✓ 0✗** | **8✓ 0✗** | **6✓ 1✗** | **9✓ 2✗** |
