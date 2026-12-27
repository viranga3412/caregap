# CareGap

Fund the one treatment a waiting pet is missing. A donor pays for a specific vaccination, deworming or neutering, and the clinic is paid after the work is done.

**Try it:** https://viranga3412.github.io/caregap/

This is a demo for the [PetFinder.my AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good) hackathon. Payments are simulated and no money moves. It is not run by PetFinder.my or SPCA Selangor.

## How it works

1. A listing says which treatments a pet has not had.
2. A model puts the pets likely to wait longest first, with at most two per rescuer.
3. Donors pay for a treatment, in full or in part.
4. The rescuer gets a single-use voucher, never cash.
5. The clinic treats the pet, confirms it, and is paid.

CareGap does not claim that a treatment leads to a faster adoption. The data shows no clear effect for vaccination, and only a small link for deworming that is not proof of a cause.

## The model

Gradient boosting predicts whether a pet is still listed after 100 days. It was tested on rescuers it had not seen, using 14,993 listings.

| | AUC | Long stays in the first fifth of the queue |
|---|---|---|
| Random order | 0.500 | 25% |
| Age and species only | 0.640 | 38% |
| **Facts about the pet only (used here)** | **0.721** | **49%** |
| Photos, description and fee added | 0.740 | 52% |

The stronger model is not used, because a rescuer could move up its queue by leaving a listing half empty.

## Run it

Open `index.html`. There is nothing to build or install, and the model runs in the browser.

Run the logic tests with Node 22: `node --test test/core.test.js`

To repeat the analysis, download `train.csv` from the competition's Data page into `analysis/`, then:

```bash
cd analysis
pip install -r requirements.txt
python caregap.py train.csv results.json   # baselines, validation, care effects
python facts_model.py train.csv x          # the model used in the app
python queue_costs.py train.csv x          # cost and fairness of the queue
python export_model.py train.csv x         # writes model.json and parity.json
```

## Not ready for real money

Vouchers, payment limits and the staff check all run in the visitor's browser, so anyone could change them. A live service needs a server, a payment provider and clinic logins.

## Credits and licence

Code and the trained model are under the MIT licence. The 24 pet listings in `pets.js` and the pictures in `photos/` are **not** covered by it. They come from the PetFinder.my Adoption Prediction dataset, are credited to PetFinder.my, and are included only to demonstrate the app. Treatment prices are from [SPCA Selangor](https://www.spca.org.my/what-we-do/spay-neuter/), December 2026. An AI coding assistant was used to write the code.
