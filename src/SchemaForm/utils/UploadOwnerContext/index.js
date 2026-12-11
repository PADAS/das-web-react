import { createContext } from 'react';

// Attachment fields upload under the id of the form that clears them on unmount.
const UploadOwnerContext = createContext(null);

export default UploadOwnerContext;
