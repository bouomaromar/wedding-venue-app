import { StyleSheet, View } from "react-native";
import Chip from "./Chip";

// A wrap of chips to pick from.
//   single choice:   <ChipSelect options={regions} value={region} onChange={setRegion} />
//   multiple choice: <ChipSelect multiple options={styles} value={styleIds} onChange={setStyleIds} />
// Options can be plain strings or { id, name } objects (as /styles and /amenities return).
const ChipSelect = ({ options, value, onChange, multiple = false }) => {
    const toggle = (id) => {
        if (!multiple) {
            onChange(id);
            return;
        }
        onChange(value.includes(id) ? value.filter((selected) => selected !== id) : [...value, id]);
    };

    return (
        <View style={styles.wrap} accessibilityRole={multiple ? undefined : "radiogroup"}>
            {options.map((option) => {
                const id = typeof option === "string" ? option : option.id;
                const label = typeof option === "string" ? option : option.name;
                const selected = multiple ? value.includes(id) : value === id;

                return <Chip key={id} label={label} selected={selected} onPress={() => toggle(id)} />;
            })}
        </View>
    );
};

const styles = StyleSheet.create({
    wrap: { flexDirection: "row", flexWrap: "wrap" }
});

export default ChipSelect;
