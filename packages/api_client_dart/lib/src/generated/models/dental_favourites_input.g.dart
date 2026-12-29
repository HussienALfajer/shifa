// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'dental_favourites_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DentalFavouritesInput _$DentalFavouritesInputFromJson(
  Map<String, dynamic> json,
) => DentalFavouritesInput(
  adult: (json['adult'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothItemEnumMap, e))
      .toList(),
  child: (json['child'] as List<dynamic>)
      .map((e) => $enumDecode(_$ToothItemEnumMap, e))
      .toList(),
);

Map<String, dynamic> _$DentalFavouritesInputToJson(
  DentalFavouritesInput instance,
) => <String, dynamic>{'adult': instance.adult, 'child': instance.child};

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
