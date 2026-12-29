// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_copy_tooth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthCopyTooth _$MouthCopyToothFromJson(Map<String, dynamic> json) =>
    MouthCopyTooth(
      beside: json['beside'] as bool,
      dot: $enumDecodeNullable(_$FoundKindEnumMap, json['dot']),
      found: (json['found'] as List<dynamic>).map((e) => e as String).toList(),
      has: (json['has'] as List<dynamic>).map((e) => e as String).toList(),
      kinds: MouthCopyKinds.fromJson(json['kinds'] as Map<String, dynamic>),
      marks: ToothMarks.fromJson(json['marks'] as Map<String, dynamic>),
      place: json['place'] as String,
      plan: (json['plan'] as List<dynamic>).map((e) => e as String).toList(),
      tooth: (json['tooth'] as num).toInt(),
      words: json['words'] as String,
    );

Map<String, dynamic> _$MouthCopyToothToJson(MouthCopyTooth instance) =>
    <String, dynamic>{
      'beside': instance.beside,
      'dot': instance.dot,
      'found': instance.found,
      'has': instance.has,
      'kinds': instance.kinds,
      'marks': instance.marks,
      'place': instance.place,
      'plan': instance.plan,
      'tooth': instance.tooth,
      'words': instance.words,
    };

const _$FoundKindEnumMap = {FoundKind.found: 'found', FoundKind.watch: 'watch'};
