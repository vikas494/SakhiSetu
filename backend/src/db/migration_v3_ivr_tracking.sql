-- SakhiSetu Migration v3: Nullable vote_responses.choice for pending/missed IVR call tracking

ALTER TABLE vote_responses
    ALTER COLUMN choice DROP NOT NULL;
