// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'teeth_change.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TeethChange _$TeethChangeFromJson(Map<String, dynamic> json) => TeethChange(
  area: $enumDecodeNullable(_$MouthAreaEnumMap, json['area']),
  beside: json['beside'] as bool,
  how: $enumDecode(_$TeethChangeHowEnumMap, json['how']),
  item: $enumDecode(_$ToothItemEnumMap, json['item']),
  planned: json['planned'] as bool,
  tooth: (json['tooth'] as num?)?.toInt(),
);

Map<String, dynamic> _$TeethChangeToJson(TeethChange instance) =>
    <String, dynamic>{
      'area': instance.area,
      'beside': instance.beside,
      'how': instance.how,
      'item': instance.item,
      'planned': instance.planned,
      'tooth': instance.tooth,
    };

const _$MouthAreaEnumMap = {
  MouthArea.mouth: 'mouth',
  MouthArea.upper: 'upper',
  MouthArea.lower: 'lower',
  MouthArea.q1: 'q1',
  MouthArea.q2: 'q2',
  MouthArea.q3: 'q3',
  MouthArea.q4: 'q4',
};

const _$TeethChangeHowEnumMap = {
  TeethChangeHow.wrong: 'wrong',
  TeethChangeHow.ended: 'ended',
  TeethChangeHow.valueNew: 'new',
};

const _$ToothItemEnumMap = {
  ToothItem.caries: 'caries',
  ToothItem.fracture: 'fracture',
  ToothItem.rootRemnant: 'root_remnant',
  ToothItem.periapicalLesion: 'periapical_lesion',
  ToothItem.mobility: 'mobility',
  ToothItem.impacted: 'impacted',
  ToothItem.partlyErupted: 'partly_erupted',
  ToothItem.watch: 'watch',
  ToothItem.missing: 'missing',
  ToothItem.extracted: 'extracted',
  ToothItem.filling: 'filling',
  ToothItem.crown: 'crown',
  ToothItem.steelCrown: 'steel_crown',
  ToothItem.veneer: 'veneer',
  ToothItem.rootCanal: 'root_canal',
  ToothItem.postCore: 'post_core',
  ToothItem.implant: 'implant',
  ToothItem.bridge: 'bridge',
  ToothItem.denture: 'denture',
  ToothItem.pulpotomy: 'pulpotomy',
  ToothItem.sealant: 'sealant',
  ToothItem.fluorideVarnish: 'fluoride_varnish',
  ToothItem.spaceMaintainer: 'space_maintainer',
  ToothItem.scaling: 'scaling',
};
