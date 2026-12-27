export const SavedNote = ({ show }: { show: boolean }) => (
  <p role="status" className="text-[15px] empty:hidden">
    {show && "Sudah disimpan."}
  </p>
);
