// The teeth of the patient whose files are shown (slice B-01-07; spec B-01b criterion 4), so that a photo
// says which of them it shows; null where the clinic has no dental chart.
import { dentitionOf, startingTeeth, type Teeth } from '@shifa/dental-chart';
import { createContext, useContext } from 'react';

export const PatientTeeth = createContext<Teeth | null>(null);
export const usePatientTeeth = () => useContext(PatientTeeth);

/** Where the chart itself was not read: as they are at that age. */
export const teethAtAge = (age: number | null): Teeth => startingTeeth(dentitionOf(age));
