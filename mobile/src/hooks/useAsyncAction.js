import { useCallback, useState } from "react";

// Runs an async action (submit, delete...), tracking `pending` so buttons can
// be disabled, and reporting failures through setError.
// `run` resolves to true when the action worked and false when it failed, so
// a screen can keep what the user typed if saving didn't work.
const useAsyncAction = (setError) => {
    const [pending, setPending] = useState(false);

    const run = useCallback(async (action) => {
        try {
            setPending(true);
            setError("");
            await action();
            return true;
        } catch (err) {
            setError(err.message);
            return false;
        } finally {
            setPending(false);
        }
    }, [setError]);

    return { run, pending };
};

export default useAsyncAction;
