// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'mouth_copy_wide.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MouthCopyWide _$MouthCopyWideFromJson(Map<String, dynamic> json) =>
    MouthCopyWide(
      kind: $enumDecode(_$MouthCopyWideKindEnumMap, json['kind']),
      text: json['text'] as String,
    );

Map<String, dynamic> _$MouthCopyWideToJson(MouthCopyWide instance) =>
    <String, dynamic>{'kind': instance.kind, 'text': instance.text};

const _$MouthCopyWideKindEnumMap = {
  MouthCopyWideKind.has: 'has',
  MouthCopyWideKind.plan: 'plan',
};
