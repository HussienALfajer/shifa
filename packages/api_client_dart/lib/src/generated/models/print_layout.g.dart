// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'print_layout.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PrintLayout _$PrintLayoutFromJson(Map<String, dynamic> json) => PrintLayout(
  bottomMm: (json['bottomMm'] as num).toInt(),
  fileNumber: json['fileNumber'] as bool,
  header: $enumDecode(_$PrintHeaderEnumMap, json['header']),
  logo: $enumDecode(_$PrintLogoPlaceEnumMap, json['logo']),
  paper: $enumDecode(_$PrintPaperEnumMap, json['paper']),
  text: $enumDecode(_$PrintTextSizeEnumMap, json['text']),
  topMm: (json['topMm'] as num).toInt(),
);

Map<String, dynamic> _$PrintLayoutToJson(PrintLayout instance) =>
    <String, dynamic>{
      'bottomMm': instance.bottomMm,
      'fileNumber': instance.fileNumber,
      'header': instance.header,
      'logo': instance.logo,
      'paper': instance.paper,
      'text': instance.text,
      'topMm': instance.topMm,
    };

const _$PrintHeaderEnumMap = {
  PrintHeader.system: 'system',
  PrintHeader.preprinted: 'preprinted',
};

const _$PrintLogoPlaceEnumMap = {
  PrintLogoPlace.right: 'right',
  PrintLogoPlace.centre: 'centre',
  PrintLogoPlace.none: 'none',
};

const _$PrintPaperEnumMap = {PrintPaper.a5: 'a5', PrintPaper.a4: 'a4'};

const _$PrintTextSizeEnumMap = {
  PrintTextSize.normal: 'normal',
  PrintTextSize.large: 'large',
};
