// The `file_list` area: the page of a list of files, which `workspace_files` draws of a workspace's
// files and `your_files` of the person's own (ADR-0073). An area gives it its operations, its frames,
// its words and what the person may do, and the page does the rest.
//
// This is the area's index file (ARCH-10).

export { useDeletionsOfDownloads } from './download_file';
export { type FileFrames, type FileReads, idOf, useFileList } from './live';
export { FilesPage, type FilesWords } from './page';
