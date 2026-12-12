import { AnnotationEditor } from '@/components/annotations/AnnotationEditor';
import { VocalLine } from '@/components/annotations/VocalLine';
import { SymbolEditor } from '@/components/symbols/SymbolEditor';
import { createPresetSymbols } from '@/constants/presetSymbols';
import { LyricLine, Song } from '@/domain/models';
import { SongForm } from '@/features/songs/SongForm';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';

const line: LyricLine = { id: 'line', text: '君に伝えたい', order: 0, annotations: [] };
describe('主要コンポーネント', () => {
  test('曲一覧の内容を表示できる', async () => {
    const songs: Song[] = [{ id: '1', title: 'テスト曲', artist: '歌手', lyrics: [], createdAt: '', updatedAt: '' }];
    const List = () => <>{songs.map((song) => <VocalLine key={song.id} line={{ id: song.id, text: `${song.title} / ${song.artist}`, order: 0, annotations: [] }} symbols={[]} editing={false} />)}</>;
    const view = await render(<List />); expect(view.getByText('テスト曲 / 歌手')).toBeTruthy();
  });
  test('新規曲を保存できる', async () => {
    const save = jest.fn(async (_song: Song) => {}); const view = await render(<SongForm onSave={save} />);
    await fireEvent.changeText(view.getByPlaceholderText('例：練習曲'), '新しい曲'); await fireEvent.changeText(view.getByPlaceholderText('歌詞を入力または貼り付け'), '一行目\n二行目'); await fireEvent.press(view.getByText('保存する'));
    await waitFor(() => expect(save).toHaveBeenCalled()); expect(save.mock.calls[0][0].lyrics).toHaveLength(2);
  });
  test('曲フォームは入力欄だけをスクロールし、保存ボタンを固定領域に表示する', async () => {
    const view = await render(<SongForm onSave={async () => {}} />);
    expect(view.getByTestId('song-form-scroll')).toBeTruthy();
    expect(within(view.getByTestId('song-form-actions')).getByRole('button', { name: '保存する' })).toBeTruthy();
    expect(within(view.getByTestId('song-form-scroll')).queryByRole('button', { name: '保存する' })).toBeNull();
  });
  test('選択した語句へ記号を追加できる', async () => {
    const save = jest.fn(); const symbols = createPresetSymbols(); const view = await render(<AnnotationEditor visible line={line} symbols={symbols} onClose={() => {}} onSave={save} />);
    await fireEvent.press(view.getByLabelText('3文字目「伝」')); await fireEvent.press(view.getByLabelText('6文字目「い」')); await fireEvent.press(view.getByText('この記号を追加')); expect(save).toHaveBeenCalled(); expect(save.mock.calls[0][0].targetType).toBe('range'); expect(save.mock.calls[0][0].range).toEqual({ start: 2, end: 6 }); expect(save.mock.calls[0][0].position).toBe('above');
  });
  test('歌詞画面で選択した範囲を引き継いで記号を追加できる', async () => {
    const save = jest.fn(); const view = await render(<AnnotationEditor visible line={line} symbols={createPresetSymbols()} initialRange={{ start: 2, end: 6 }} onClose={() => {}} onSave={save} />);
    expect(view.getByText(/選択中：.*伝えたい/)).toBeTruthy(); await fireEvent.press(view.getByText('この記号を追加')); expect(save.mock.calls[0][0].range).toEqual({ start: 2, end: 6 }); expect(save.mock.calls[0][0].targetTextSnapshot).toBe('伝えたい');
  });
  test('文字と文字の間へブレス記号を追加できる', async () => {
    const save = jest.fn(); const symbols = createPresetSymbols(); const view = await render(<AnnotationEditor visible line={line} symbols={symbols} onClose={() => {}} onSave={save} />);
    await fireEvent.press(view.getByText('文字の間（ブレス）'));
    await fireEvent.press(view.getByLabelText('「に」と「伝」の間'));
    await fireEvent.press(view.getByLabelText('ブレス、ここで息を吸う'));
    await fireEvent.press(view.getByText('この記号を追加'));
    expect(save).toHaveBeenCalled();
    expect(save.mock.calls[0][0]).toMatchObject({ targetType: 'boundary', position: 'inline', boundary: { index: 2 } });
  });
  test('語句ごとに同じ高さの記号レーンを確保する', async () => {
    const symbols = createPresetSymbols(); const annotated: LyricLine = { ...line, annotations: [{ id: 'a', symbolId: symbols[0].id, position: 'below', targetType: 'range', range: { start: 2, end: 6 }, targetTextSnapshot: '伝えたい', status: 'valid', createdAt: '', updatedAt: '' }] }; const view = await render(<VocalLine line={annotated} symbols={symbols} editing={false} />); expect(view.getAllByTestId('range-marker-lane')).toHaveLength(2); expect(view.getByText(symbols[0].symbol)).toBeTruthy(); expect(StyleSheet.flatten(view.getByText('伝えたい').props.style)?.backgroundColor).toBeUndefined();
  });
  test('ブレス記号を歌詞上ではなく文字の間へ表示する', async () => {
    const symbols = createPresetSymbols(); const breath = symbols.find((symbol) => symbol.name === 'ブレス')!;
    const annotated: LyricLine = { ...line, annotations: [{ id: 'breath', symbolId: breath.id, position: 'inline', targetType: 'boundary', boundary: { index: 2, beforeTextSnapshot: '君に', afterTextSnapshot: '伝えたい' }, status: 'valid', createdAt: '', updatedAt: '' }] };
    const view = await render(<VocalLine line={annotated} symbols={symbols} editing={false} />);
    expect(view.getByTestId('boundary-marker')).toBeTruthy();
    expect(view.getByText('君に')).toBeTruthy();
    expect(view.getByText('伝えたい')).toBeTruthy();
    expect(view.getByLabelText('ブレス、文字の間')).toBeTruthy();
    expect(view.queryByTestId('range-marker-lane')).toBeNull();
  });
  test.each([['君', '↑', 20], ['i', 'Mix', 30]])('文字「%s」と上の記号「%s」は幅の大小によらず同じ中心に揃う', async (text, customText, fontSize) => {
    const annotated: LyricLine = { ...line, text, annotations: [{ id: 'a', symbolId: '', customText, position: 'above', targetType: 'range', range: { start: 0, end: 1 }, status: 'valid', createdAt: '', updatedAt: '' }] };
    const view = await render(<VocalLine line={annotated} symbols={[]} editing={false} fontSize={fontSize} onCharacterPress={() => {}} />);
    const cell = within(view.getByTestId('lyric-segment-0'));
    expect(cell.getByTestId('range-marker-lane')).toHaveStyle({ justifyContent: 'center' });
    expect(cell.getByTestId('marked-lyric')).toHaveStyle({ alignSelf: 'center', maxWidth: '100%' });
    expect(within(cell.getByTestId('marked-lyric')).getByText(text)).toBeTruthy();
  });
  test('歌詞の枠を表示せず長い行を画面幅内で折り返せる', async () => {
    const longLine: LyricLine = { ...line, text: '空白のない長い日本語歌詞'.repeat(12) };
    const view = await render(<VocalLine line={longLine} symbols={[]} editing={false} />);
    const containerStyle = StyleSheet.flatten(view.getByTestId('vocal-line').props.style);
    const segmentsStyle = StyleSheet.flatten(view.getByTestId('lyric-segments').props.style);
    const segmentStyle = StyleSheet.flatten(view.getByTestId('lyric-segment-0').props.style);

    expect(containerStyle.backgroundColor).toBeUndefined();
    expect(containerStyle.borderWidth).toBeUndefined();
    expect(segmentsStyle).toMatchObject({ width: '100%', maxWidth: '100%', flexWrap: 'wrap' });
    expect(segmentStyle).toMatchObject({ maxWidth: '100%', minWidth: 0, flexShrink: 1 });
  });
  test('統合画面では歌詞タップで編集を開ける', async () => {
    const select = jest.fn(); const view = await render(<VocalLine line={line} symbols={[]} editing={false} onPress={select} />); expect(view.queryByText('＋ 記号追加')).toBeNull(); await fireEvent.press(view.getByRole('button', { name: '歌詞「君に伝えたい」を選択' })); expect(select).toHaveBeenCalled();
  });
  test('カスタム記号を作成できる', async () => {
    const save = jest.fn(); const view = await render(<SymbolEditor visible onClose={() => {}} onSave={save} />);
    await fireEvent.changeText(view.getByPlaceholderText('↑、♪、Mixなど'), '響'); await fireEvent.changeText(view.getByPlaceholderText('例：響きを集める'), '響きを集める'); await fireEvent.press(view.getByText('保存する'));
    expect(save).toHaveBeenCalled(); expect(save.mock.calls[0][0].isPreset).toBe(false);
  });
});
